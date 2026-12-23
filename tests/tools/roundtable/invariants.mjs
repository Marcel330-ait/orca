import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mock } from 'node:test'
import { Scheduler, createRoom } from '../../../src/main/roundtable/scheduler.ts'
import { codexEvents } from '../../../src/main/roundtable/codex-events.ts'

// Do not settle on abort. Exercise late provider callbacks and outstanding cleanup.
function fixture(settings = {}) {
  const room = createRoom({
    title: 'Isolation',
    names: ['Ada', 'Lin'],
    mode: 'independent',
    concurrency: 2,
    rounds: 1,
    ...settings
  })
  const calls = []
  function invoke(input) {
    const { promise, resolve } = Promise.withResolvers()
    const receipt = { threadId: randomUUID(), turnId: randomUUID(), model: 'test' }
    calls.push({
      ...input,
      receipt,
      async reply(answer, override = {}) {
        resolve({ ...receipt, answer, ...override })
        await promise
      }
    })
    input.received(receipt)
    return promise
  }
  const scheduler = new Scheduler(room, invoke, () => {}, 10_000)
  return {
    room,
    scheduler,
    calls,
    statuses: () => room.deliveries.map((item) => item.status)
  }
}

export const invariants = {
  async U1() {
    const { scheduler, calls, statuses } = fixture({ names: ['Ada', 'Lin', 'Noor', 'Bo'] })
    scheduler.send(randomUUID(), 'Question')
    assert.deepEqual(statuses(), ['received', 'received', 'queued', 'queued'])
    await calls[1].reply('Second')
    assert.deepEqual(statuses(), ['received', 'replied', 'received', 'queued'])
    await calls[2].reply('Third')
    assert.deepEqual(statuses(), ['received', 'replied', 'replied', 'received'])
    await calls[3].reply('Fourth')
    await calls[0].reply('First')
    assert.deepEqual(statuses(), ['replied', 'replied', 'replied', 'replied'])
    assert.equal(calls.length, 4)
    assert.equal(scheduler.busy, false)
  },
  async U2() {
    const { scheduler, calls, room } = fixture({ concurrency: 1 })
    const id = randomUUID()
    scheduler.send(id, 'Initial')
    await calls[0].reply('Ada-private')
    assert.doesNotMatch(calls[1].prompt, /Ada-private/)
    assert.deepEqual(room.deliveries[1].contextIds, [id])
    await calls[1].reply('Lin-private')
    scheduler.send(randomUUID(), 'Follow up')
    assert.match(calls[2].prompt, /Ada-private/)
    assert.doesNotMatch(calls[2].prompt, /Lin-private/)
    await calls[2].reply('Ada-second')
    assert.match(calls[3].prompt, /Lin-private/)
    assert.doesNotMatch(calls[3].prompt, /Ada-private|Ada-second/)
    await calls[3].reply('Lin-second')
    assert.equal(scheduler.busy, false)
  },
  async U3() {
    const { room, scheduler, calls, statuses } = fixture({ mode: 'discussion', rounds: 2 })
    scheduler.send(randomUUID(), 'Discuss')
    await calls[1].reply('Lin-first')
    assert.deepEqual(statuses(), ['received', 'replied', 'queued', 'queued'])
    await calls[0].reply('Ada-first')
    assert.equal(calls.length, 4)
    assert.match(calls[2].prompt, /Lin-first/)
    assert.match(calls[3].prompt, /Ada-first/)
    assert.ok(room.deliveries[2].contextIds.includes(room.deliveries[1].id))
    assert.ok(room.deliveries[3].contextIds.includes(room.deliveries[0].id))
    await calls[2].reply('@Lin again')
    await calls[3].reply('@all again')
    assert.deepEqual(statuses(), ['replied', 'replied', 'replied', 'replied'])
    assert.equal(calls.length, 4)
    assert.equal(scheduler.busy, false)
  },
  async U4() {
    const { scheduler, calls, room } = fixture()
    assert.throws(() => scheduler.send(randomUUID(), '@Missing hello'))
    assert.throws(() => scheduler.send(randomUUID(), '@Lin @Missing hello'))
    assert.equal(room.posts.length, 0)
    assert.equal(calls.length, 0)
    scheduler.send(randomUUID(), '@Lin hello')
    assert.deepEqual(room.posts[0].recipients, [room.members[1].id])
    assert.equal(calls.length, 1)
    await calls[0].reply('Hello')
    scheduler.send(randomUUID(), '@all hi')
    assert.deepEqual(
      room.posts[1].recipients,
      room.members.map((member) => member.id)
    )
    assert.equal(calls.length, 3)
    await calls[1].reply('Hi')
    await calls[2].reply('Hi')
  },
  async U5() {
    const { scheduler, calls, room } = fixture()
    const id = randomUUID()
    scheduler.send(id, '@Ada hello')
    scheduler.send(id, '@Ada hello')
    assert.throws(() => scheduler.send(id, 'Different'))
    assert.throws(() => scheduler.send(room.deliveries[0].id, 'Conflict'))
    await calls[0].reply('Once')
    scheduler.send(id, '@Ada hello')
    assert.equal(room.posts.length, 1)
    assert.equal(room.deliveries.length, 1)
    assert.equal(room.deliveries[0].answer, 'Once')
    assert.equal(calls.length, 1)
  },
  async U6() {
    const { notify, bind } = codexEvents()
    const thread = randomUUID()
    const turn = randomUUID()
    const item = (threadId, turnId, text) =>
      notify('item/completed', {
        threadId,
        turnId,
        item: { type: 'agentMessage', phase: 'final_answer', text }
      })
    const done = (threadId, id) =>
      notify('turn/completed', {
        threadId,
        turn: { id, status: 'completed' }
      })
    done(randomUUID(), turn)
    done(thread, randomUUID())
    item(thread, turn, 'Correct')
    item(randomUUID(), turn, 'Other thread')
    const reply = bind(thread, turn, new AbortController().signal)
    item(thread, randomUUID(), 'Earlier turn')
    done(thread, turn)
    assert.equal(await reply, 'Correct')
    const { scheduler, calls, statuses, room } = fixture()
    scheduler.send(randomUUID(), 'Match receipts')
    await calls[0].reply('Wrong', { threadId: randomUUID() })
    await calls[1].reply('Wrong', { turnId: randomUUID() })
    assert.deepEqual(statuses(), ['failed', 'failed'])
    assert.deepEqual(
      room.deliveries.map((delivery) => delivery.answer),
      [undefined, undefined]
    )
  },
  async U7() {
    mock.timers.enable({ apis: ['setTimeout'] })
    try {
      const { scheduler, calls, statuses, room } = fixture({ concurrency: 1 })
      scheduler.send(randomUUID(), 'Timeout')
      mock.timers.tick(10_000)
      assert.equal(calls[0].signal.aborted, true)
      assert.deepEqual(statuses(), ['timed-out', 'queued'])
      assert.equal(calls.length, 1)
      await calls[0].reply('Late reply')
      assert.equal(room.deliveries[0].answer, undefined)
      assert.deepEqual(statuses(), ['timed-out', 'received'])
      await calls[1].reply('Current reply')
      assert.deepEqual(statuses(), ['timed-out', 'replied'])
      assert.equal(room.deliveries[1].answer, 'Current reply')
    } finally {
      mock.timers.reset()
    }
  },
  async U8() {
    const { scheduler, calls, statuses } = fixture({ concurrency: 1 })
    scheduler.send(randomUUID(), 'First')
    scheduler.pause()
    scheduler.send(randomUUID(), '@Ada Interjection')
    await calls[0].reply('Already running')
    assert.equal(calls.length, 1)
    assert.deepEqual(statuses(), ['replied', 'queued', 'queued'])
    scheduler.resume()
    assert.deepEqual(statuses(), ['replied', 'received', 'queued'])
    await calls[1].reply('Resumed')
    assert.match(calls[2].prompt, /Interjection/)
    await calls[2].reply('Done')
    assert.deepEqual(statuses(), ['replied', 'replied', 'replied'])
  },
  async U9() {
    const { scheduler, calls, statuses, room } = fixture({ concurrency: 1 })
    const id = randomUUID()
    scheduler.send(id, 'Stop')
    scheduler.stop()
    assert.equal(calls[0].signal.aborted, true)
    assert.deepEqual(statuses(), ['cancelled', 'cancelled'])
    calls[0].received({ ...calls[0].receipt, turnId: randomUUID() })
    await calls[0].reply('Delayed')
    assert.throws(() => scheduler.resume())
    assert.throws(() => scheduler.send(id, 'Stop'))
    assert.throws(() => scheduler.send(randomUUID(), 'New'))
    assert.deepEqual(statuses(), ['cancelled', 'cancelled'])
    assert.equal(room.deliveries[0].answer, undefined)
    assert.equal(room.status, 'stopped')
    assert.equal(scheduler.busy, false)
    assert.equal(calls.length, 1)
  }
}
