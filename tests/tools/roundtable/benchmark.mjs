import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { build } from 'esbuild'
import { runProcessSync } from '@orca/process-host'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const outfile = resolve('out/roundtable/bench.cjs')
await build({
  entryPoints: ['src/main/roundtable/scheduler.ts'],
  bundle: true,
  packages: 'external',
  platform: 'node',
  format: 'cjs',
  target: 'node24',
  outfile
})
const {
  default: { createRoom, Scheduler }
} = await import(pathToFileURL(outfile).href)
const revision = runProcessSync({ program: 'git', args: ['rev-parse', 'HEAD'], timeoutMs: 10000 })
assert.equal(revision.code, 0)
const timestamp = new Date().toISOString()
const start = performance.now()
let replies = 0
for (let i = 0; i < 100; i++) {
  const room = createRoom({
    title: 'Benchmark',
    names: ['A', 'B', 'C', 'D'],
    mode: 'discussion',
    concurrency: 2,
    rounds: 2
  })
  const scheduler = new Scheduler(
    room,
    async ({ received }) => {
      const receipt = { threadId: randomUUID(), turnId: randomUUID(), model: 'fixture' }
      received(receipt)
      return { ...receipt, answer: 'Synthetic reply' }
    },
    () => {}
  )
  scheduler.send(randomUUID(), '@all Example')
  await scheduler.settled()
  assert.equal(scheduler.busy, false)
  replies += room.deliveries.filter((d) => d.status === 'replied').length
}
const elapsedMs = performance.now() - start
console.log(
  JSON.stringify({
    sha: revision.stdout.trim(),
    timestamp,
    suiteVersion: 'scheduler-benchmark-v1',
    rooms: 100,
    expected: 800,
    executed: replies,
    passed: replies,
    failed: 0,
    missing: 800 - replies,
    skipped: 0,
    elapsedMs,
    scope: 'In-memory scheduler only, synthetic provider, no network, disk or UI'
  })
)
assert.equal(replies, 800)
