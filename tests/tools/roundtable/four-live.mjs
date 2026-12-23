import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect } from '@playwright/test'
import { hidden } from './desktop.mjs'
import { experiment } from './evidence.mjs'

const ids = [
  'I-room',
  'I1',
  'I2',
  'I3',
  'I4',
  'D-room',
  'D1',
  'D2',
  'D3',
  'D4',
  'D5',
  'D6',
  'D7',
  'D8'
]
const prompt =
  '@all 若没有历史消息，只输出你的显示名（去掉开头的符号）加短横线和自选的五个大写英文字母。若有历史消息，只逐字抄录上一轮全部四条回复（包括自己的），用空格分隔。'
const names = ['小满', '青禾', '北辰', '白露']
const threads = new Set()
const turns = new Set()
function peak(batch, key) {
  return Math.max(
    ...batch.map((d) => batch.filter((o) => o[key] <= d[key] && o.endedAt > d[key]).length)
  )
}

async function launch(dir, prefix, check) {
  const discussion = prefix === 'D'
  const rounds = discussion ? 2 : 1
  const directory = await mkdtemp(join(dir, `${prefix}-`))
  const signal = AbortSignal.timeout(rounds * 130000 + 60000)
  await check(`${prefix}-room`, async () => {
    const room = await hidden(
      'desktop.cjs',
      directory,
      { signal },
      async ({ page, byId, send }) => {
        const read = () => page.evaluate(async () => (await window.roundtable.read()).rooms[0])
        await byId('add-member').click()
        await byId('add-member').click()
        if (discussion) {
          await byId('discussion').click()
        }
        await byId('concurrency').fill('4')
        await byId('create').click()
        await byId('composer').waitFor()
        const initial = await read()
        assert.deepEqual(initial.setup.names, names)
        assert.equal(initial.setup.concurrency, 4)
        assert.equal(initial.setup.mode, discussion ? 'discussion' : 'independent')
        assert.equal(initial.setup.rounds, rounds)
        assert.equal(initial.posts.length + initial.deliveries.length, 0)
        await send(prompt)
        await expect
          .poll(
            async () => {
              const { deliveries } = await read()
              return (
                deliveries.length === rounds * 4 &&
                deliveries.every((d) => !['queued', 'received', 'starting'].includes(d.status))
              )
            },
            { timeout: rounds * 130000 }
          )
          .toBe(true)
        const state = await read()
        await writeFile(join(dir, `${prefix}.json`), JSON.stringify(state, null, 2))
        assert.equal(state.posts.length, 1)
        const [post] = state.posts
        assert.equal(post.text, prompt)
        const roster = state.members.map((m) => m.id)
        assert.equal(new Set(roster).size, 4)
        assert.deepEqual(
          state.members.map((m) => m.name),
          names
        )
        assert.deepEqual(post.recipients, roster)
        assert.equal(new Set(state.deliveries.map((d) => d.id)).size, rounds * 4)
        for (const [i, d] of state.deliveries.entries()) {
          await check(prefix + (i + 1), async () => {
            assert.equal(d.status, 'replied', d.error)
            assert.equal(d.memberId, roster[i % 4])
            assert.equal(d.postId, post.id)
            assert.equal(d.round, i < 4 ? 1 : 2)
            assert.ok(
              d.startedAt >= post.at && d.startedAt <= d.receivedAt && d.receivedAt <= d.endedAt
            )
            const { threadId, turnId, model } = d.receipt
            assert.ok(threadId && turnId && model && !threads.has(threadId) && !turns.has(turnId))
            threads.add(threadId)
            turns.add(turnId)
            const previous = i < 4 ? [] : state.deliveries.slice(0, 4)
            assert.deepEqual(d.contextIds, [...previous.map((o) => o.id), post.id])
            if (i < 4) {
              assert.match(d.answer, new RegExp(`^${names[i]}-[A-Z]{5}$`, 'u'))
            } else {
              assert.deepEqual(
                d.answer.trim().split(/\s+/u).sort(),
                previous.map((o) => o.answer).sort()
              )
            }
            await byId('transcript')
              .locator(`[data-message-id="${d.id}"]`)
              .getByText(d.answer, { exact: true })
              .waitFor()
            return d
          })
        }
        await byId('stop').click()
        await byId('confirm-stop').click()
        await expect.poll(async () => (await read()).status).toBe('stopped')
        return read()
      }
    )
    signal.throwIfAborted()
    const archived = JSON.parse(await readFile(join(directory, 'roundtable-v1.json'), 'utf8'))
    assert.deepEqual(archived, { version: 1, rooms: [room] })
    const batches = Array.from({ length: rounds }, (_, i) =>
      room.deliveries.filter((d) => d.round === i + 1)
    )
    if (discussion) {
      assert.ok(
        Math.max(...batches[0].map((d) => d.endedAt)) <=
          Math.min(...batches[1].map((d) => d.startedAt))
      )
    }
    return batches.map((batch) => {
      const slots = peak(batch, 'startedAt')
      const admitted = peak(batch, 'receivedAt')
      assert.equal(slots, 4)
      assert.equal(admitted, 4)
      return { slots, admitted }
    })
  })
}

assert.ok(
  process.argv.includes('--live'),
  'Explicit --live required. Uses up to 12 subscription turns.'
)
process.env.ORCA_BACKGROUND_LAUNCH = '1'
await experiment('four-real-v1', ids, async ({ dir, check }) => {
  await import('../../../config/scripts/roundtable/build.mjs')
  await launch(dir, 'I', check)
  await launch(dir, 'D', check)
})
