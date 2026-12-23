import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { _electron as electron, expect } from '@playwright/test'
import { build } from 'esbuild'

const output = resolve('out/roundtable')
const profile = () => mkdtemp(join(output, 'test-'))
const viewport = { width: 1280, height: 820 }

export async function hidden(entry, directory, evidence, check) {
  const application = await electron.launch({
    args: [join(output, entry), `--user-data-dir=${directory}`],
    env: { ...process.env, ORCA_BACKGROUND_LAUNCH: '1' },
    timeout: 25000
  })
  const cancel = () => void application.close().catch(() => undefined)
  evidence.signal.addEventListener('abort', cancel, { once: true })
  try {
    evidence.signal.throwIfAborted()
    const page = await application.firstWindow({ timeout: 15000 })
    page.setDefaultTimeout(10000)
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.setViewportSize(viewport)
    await page.waitForLoadState('load')
    assert.equal(
      await application.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows().some((w) => w.isVisible())
      ),
      false
    )
    const byId = (id) => page.getByTestId(id)
    const send = async (text) => {
      await byId('composer').fill(text)
      await byId('send').click()
      await page.waitForFunction(
        () => document.querySelector('[data-testid=composer]')?.value === ''
      )
    }
    const result = await check({ page, byId, send })
    assert.deepEqual(errors, [])
    return result
  } finally {
    evidence.signal.removeEventListener('abort', cancel)
    await application.close()
  }
}

async function waitForReplies(page, count) {
  let room
  await expect
    .poll(
      async () => {
        room = await page.evaluate(async () => (await window.roundtable.read()).rooms[0])
        return (
          room.deliveries.length === count &&
          room.deliveries.every((item) => !['starting', 'queued', 'received'].includes(item.status))
        )
      },
      { timeout: 130000 }
    )
    .toBe(true)
  for (const item of room.deliveries) {
    assert.equal(item.status, 'replied', item.error)
    assert.ok(item.receipt?.threadId && item.receipt.turnId && item.answer?.trim())
    assert.ok(item.endedAt >= item.receivedAt && item.receivedAt >= item.startedAt)
  }
  return room
}

export async function realSessions(evidence) {
  const directory = await profile()
  const room = await hidden('desktop.cjs', directory, evidence, async ({ page, byId, send }) => {
    await byId('discussion').click()
    await byId('create').click()
    await send('@小满 请任选四个不同的大写英文字母，只回复这四个字母。')
    const first = await waitForReplies(page, 1)
    const [a] = first.deliveries
    assert.equal(a.memberId, first.members[0].id)
    assert.match(a.answer, /^[A-Z]{4}$/)
    await send('@青禾 请原样复述上一位成员刚刚回复的四个字母，只回复这四个字母。')
    const result = await waitForReplies(page, 2)
    const b = result.deliveries[1]
    assert.equal(b.memberId, result.members[1].id)
    assert.notEqual(b.receipt.threadId, a.receipt.threadId)
    assert.notEqual(b.receipt.turnId, a.receipt.turnId)
    assert.ok(b.contextIds.includes(a.id))
    assert.equal(b.answer, a.answer)
    await byId('transcript').getByText(a.answer, { exact: true }).nth(1).waitFor()
    await byId('stop').click()
    await byId('confirm-stop').click()
    await byId('new-room').waitFor()
    await page.waitForFunction(() => !document.querySelector('[data-testid=new-room]')?.disabled)
    return page.evaluate(async () => (await window.roundtable.read()).rooms[0])
  })
  assert.equal(room.status, 'stopped')
  evidence.live = { room, directory }
  return {
    matchedReplies: room.deliveries.length,
    distinctThreads: 2,
    peerAnswerReproduced: true,
    models: room.deliveries.map((d) => d.receipt.model)
  }
}

export async function historyScroll(evidence) {
  const directory = await profile()
  let intercepted = false
  // Build a separate test main. Production has no fixture switch or renderer-controlled provider.
  await build({
    entryPoints: ['src/main/roundtable/desktop.ts'],
    bundle: true,
    packages: 'external',
    outfile: join(output, 'fixture.cjs'),
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    plugins: [
      {
        name: 'synthetic-replies',
        setup(builder) {
          builder.onLoad({ filter: /[\\/]roundtable[\\/]codex\.ts$/ }, () => {
            intercepted = true
            return {
              contents: `import { randomUUID } from 'node:crypto'
        export function codexProvider() {
          return async ({prompt,received}) => {
            const receipt = {threadId: randomUUID(), turnId:randomUUID(), model:'演示数据'}
            received(receipt)
            const answers = {
              '小满': '可以先在小范围试行，记录大家每天寻找信息所花的时间，作为比较基线。',
              '青禾': '我会保留一个固定的答疑时段。遇到需要马上处理的问题，也可以直接联系负责人。',
              '北辰': '建议把每条决定和执行人放在同一条记录里，方便后来加入的人查找。',
              '白露': '一周后收集反馈，看看哪些讨论可以异步完成，哪些仍然需要开会。'
            }
            const name = Object.keys(answers).find(n => prompt.startsWith('Your display name is @'+n+'.'))
            const urgent = prompt.endsWith('有紧急情况怎么办？')
            return {...receipt,answer: urgent ? '紧急事项直接联系当班负责人，再把处理结果补到讨论记录里。' : answers[name]}
          }
        }`
            }
          })
        }
      }
    ]
  })
  assert.ok(intercepted, 'Refusing to launch without the synthetic provider')
  return hidden('fixture.cjs', directory, evidence, async ({ page, byId, send }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await byId('language').click()
    await page.getByRole('heading', { name: 'New group chat' }).waitFor()
    await byId('language').click()
    await page.getByRole('heading', { name: '新建群聊' }).waitFor()
    await byId('title').fill('团队如何减少会议？')
    await byId('add-member').click()
    await byId('add-member').click()
    await byId('discussion').click()
    await byId('rounds').fill('1')
    await page.screenshot({ path: join(evidence.dir, 'setup.png') })
    await byId('create').click()
    await send('@all 如果每周少开两次例会，怎样让信息依然畅通？')
    const first = await waitForReplies(page, 4)
    assert.equal(first.members.length, 4)
    evidence.fixtureRoom = first
    const transcript = byId('transcript')
    await transcript.locator('article').nth(4).waitFor()
    await page.screenshot({ path: join(evidence.dir, 'chat.png') })
    await send('@all 具体该记录哪些内容？')
    await waitForReplies(page, 8)
    await transcript.locator('article').nth(9).waitFor({ state: 'attached' })
    assert.ok(await transcript.evaluate((el) => el.scrollHeight > el.clientHeight + 100))
    await transcript.evaluate((el) => {
      el.scrollTop = 0
    })
    await byId('jump-latest').waitFor()
    const top = await transcript.evaluate((el) => el.scrollTop)
    await byId('pause').click()
    await send('@青禾 有紧急情况怎么办？')
    const queued = await page.evaluate(async () =>
      (await window.roundtable.read()).rooms[0].deliveries.at(-1)
    )
    assert.equal(queued.status, 'queued')
    await byId('resume').click()
    const done = await waitForReplies(page, 9)
    await transcript.locator('article').nth(11).waitFor({ state: 'attached' })
    assert.equal(await transcript.evaluate((el) => el.scrollTop), top)
    assert.ok(await byId('jump-latest').isVisible())
    await byId('jump-latest').click()
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.waitForFunction(() => document.documentElement.classList.contains('dark'))
    await page.screenshot({ path: join(evidence.dir, 'discussion-dark.png') })
    assert.ok(done.deliveries.every((item) => item.receipt.model === '演示数据'))
    return {
      viewport,
      posts: done.posts.length,
      deliveries: done.deliveries.length,
      scrollTop: top,
      synthetic: true
    }
  })
}
