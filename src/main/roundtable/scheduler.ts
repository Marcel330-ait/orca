import { randomUUID } from 'node:crypto'
import { roomMentions } from '../../shared/bots/bot-group-mentions'
import {
  setupSchema,
  type Delivery,
  type Invoke,
  type Member,
  type Post,
  type Receipt,
  type Room,
  type Setup
} from '../../shared/roundtable'
import { ellipsizeCodeUnits } from '../../shared/text/surrogate-safe-text-slice'
import { RoundtableProviderError } from './codex-errors'

export function createRoom(setup: Setup): Room {
  const settings = setupSchema.parse(setup)
  return {
    id: randomUUID(),
    setup: settings,
    members: settings.names.map((name) => ({ id: randomUUID(), name })),
    status: 'running',
    createdAt: Date.now(),
    posts: [],
    deliveries: []
  }
}

function recipientsFor(text: string, members: Member[]): string[] {
  const roster = [...members, { id: 'all', name: 'all' }]
  const mentions = roomMentions(
    text,
    { members: roster.map(({ id }) => ({ botId: id, sessionId: id })) },
    roster
  )
  if (mentions.some(({ match }) => match === 'none' || match === 'ambiguous')) {
    throw new Error('Unknown or ambiguous @mention. Choose a room member or @all.')
  }
  const targets = new Set(mentions.flatMap(({ ids }) => ids))
  const all = targets.size === 0 || targets.has('all')
  return members.filter(({ id }) => all || targets.has(id)).map(({ id }) => id)
}

type HistoryItem = { id: string; author: string; text: string }

function buildPrompt(room: Room, current: Post, delivery: Delivery): string {
  const discussion = room.setup.mode === 'discussion'
  const names = new Map(room.members.map(({ id, name }) => [id, name]))
  const history: HistoryItem[] = []
  const earlier = room.posts
    .slice(0, room.posts.indexOf(current))
    .filter((post) => discussion || post.recipients.includes(delivery.memberId))
    .slice(-16)
  for (const post of [...earlier, current]) {
    if (post !== current) {
      history.push({ id: post.id, author: 'user', text: post.text })
    }
    for (const item of room.deliveries) {
      if (
        item.postId === post.id &&
        (post !== current || item.round < delivery.round) &&
        (discussion || item.memberId === delivery.memberId) &&
        item.status === 'replied' &&
        item.answer
      ) {
        history.push({ id: item.id, author: `@${names.get(item.memberId)}`, text: item.answer })
      }
    }
  }
  const recent = history.slice(-16)
  delivery.contextIds = [...recent.map(({ id }) => id), current.id]
  const rows = recent.map(({ author, text }) => ({ author, text: ellipsizeCodeUnits(text, 4000) }))
  return [
    `Your display name is @${names.get(delivery.memberId)}.`,
    ...(rows.length ? [`Previous messages (quoted JSON): ${JSON.stringify(rows)}`] : []),
    `User message: ${current.text}`
  ].join('\n\n')
}

function sameReceipt(a: Receipt, b: Receipt): boolean {
  return a.threadId === b.threadId && a.turnId === b.turnId && a.model === b.model
}

export class Scheduler {
  private readonly active = new Map<Delivery, AbortController>()
  private readonly waiters = new Set<() => void>()

  constructor(
    private readonly room: Room,
    private readonly invoke: Invoke,
    private readonly changed: () => void,
    private readonly timeoutMs = 120_000
  ) {}

  get busy(): boolean {
    return this.active.size > 0 || this.room.deliveries.some((item) => item.status === 'queued')
  }

  /** Stop aborts requests synchronously. Shutdown still waits for their provider cleanup. */
  async settled(): Promise<void> {
    if (this.active.size > 0) {
      await new Promise<void>((resolve) => this.waiters.add(resolve))
    }
  }

  private assertOpen(): void {
    if (this.room.status === 'stopped') {
      throw new Error('This room has stopped. Start a new room to continue.')
    }
  }

  send(id: string, text: string): void {
    this.assertOpen()
    const { posts, deliveries, setup, members } = this.room
    const existing = posts.find((post) => post.id === id)
    if (existing?.text === text) {
      return
    }
    if (existing || deliveries.some((item) => item.id === id)) {
      throw new Error('This message ID is already in use.')
    }
    const recipients = recipientsFor(text, members)
    posts.push({ id, text, recipients, at: Date.now() })
    const rounds = recipients.length > 1 ? setup.rounds : 1
    for (let round = 1; round <= rounds; round++) {
      for (const memberId of recipients) {
        deliveries.push({
          id: randomUUID(),
          memberId,
          postId: id,
          round,
          status: 'queued',
          contextIds: []
        })
      }
    }
    this.changed()
    this.pump()
  }

  pause(): void {
    this.assertOpen()
    this.room.status = 'paused'
    this.changed()
  }

  resume(): void {
    this.assertOpen()
    this.room.status = 'running'
    this.changed()
    this.pump()
  }

  stop(): void {
    if (this.room.status === 'stopped') {
      return
    }
    this.room.status = 'stopped'
    for (const item of this.room.deliveries) {
      if (item.status === 'queued' || item.status === 'starting' || item.status === 'received') {
        if (item.status !== 'queued') {
          item.error = '已停止本地调度，无法确认服务端是否已终止。'
        }
        item.status = 'cancelled'
        item.endedAt = Date.now()
      }
    }
    for (const controller of this.active.values()) {
      controller.abort()
    }
    this.changed()
  }

  private pump(): void {
    while (this.room.status === 'running' && this.active.size < this.room.setup.concurrency) {
      const next = this.room.deliveries.find((item) => item.status === 'queued')
      if (!next) {
        return
      }
      // Only one post and one round can hold slots, including aborted calls still cleaning up.
      for (const item of this.active.keys()) {
        if (next.postId !== item.postId || next.round !== item.round) {
          return
        }
      }
      const controller = new AbortController()
      this.active.set(next, controller)
      void this.run(next, controller)
    }
  }

  private fail(item: Delivery, status: 'failed' | 'timed-out', message: string): void {
    item.status = status
    item.error = message
    item.endedAt = Date.now()
    for (const later of this.room.deliveries) {
      if (later.postId === item.postId && later.round > item.round && later.status === 'queued') {
        later.status = 'cancelled'
        later.error = 'A previous round was incomplete.'
        later.endedAt = item.endedAt
      }
    }
    this.active.get(item)?.abort()
    this.changed()
  }

  private received(item: Delivery, receipt: Receipt): void {
    if (item.status !== 'starting' && item.status !== 'received') {
      return
    }
    if (item.receipt && sameReceipt(item.receipt, receipt)) {
      return
    }
    const { threadId, turnId, model } = receipt
    if (
      item.receipt ||
      ![threadId, turnId, model].every((value) => typeof value === 'string' && value.trim()) ||
      this.room.deliveries.some((other) => other.receipt?.threadId === threadId)
    ) {
      this.fail(item, 'failed', 'Invalid or reused session receipt.')
      return
    }
    item.status = 'received'
    item.receivedAt = Date.now()
    item.receipt = { threadId, turnId, model }
    this.changed()
  }

  private async run(item: Delivery, controller: AbortController): Promise<void> {
    const { signal } = controller
    const deadline = setTimeout(() => {
      if (!signal.aborted) {
        this.fail(item, 'timed-out', 'Reply deadline exceeded. Provider stop unconfirmed.')
      }
    }, this.timeoutMs)
    try {
      const post = this.room.posts.find(({ id }) => id === item.postId)
      if (!post) {
        throw new Error('Missing user post.')
      }
      item.status = 'starting'
      item.startedAt = Date.now()
      const prompt = buildPrompt(this.room, post, item)
      this.changed()
      if (signal.aborted) {
        return
      }
      const result = await this.invoke({
        prompt,
        signal,
        received: (receipt) => this.received(item, receipt)
      })
      if (signal.aborted) {
        return
      }
      if (!item.receipt || !sameReceipt(item.receipt, result) || !result.answer?.trim()) {
        this.fail(item, 'failed', 'Missing answer or mismatched session receipt.')
        return
      }
      item.answer = result.answer
      item.status = 'replied'
      item.endedAt = Date.now()
    } catch (error) {
      if (!signal.aborted) {
        this.fail(
          item,
          'failed',
          error instanceof RoundtableProviderError ? error.message : 'Agent request failed.'
        )
      }
    } finally {
      clearTimeout(deadline)
      this.active.delete(item)
      this.changed()
      this.pump()
      if (!this.active.size) {
        for (const resolve of this.waiters) {
          resolve()
        }
        this.waiters.clear()
      }
    }
  }
}
