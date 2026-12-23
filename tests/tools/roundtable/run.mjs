import { build } from 'esbuild'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { runProcessSync } from '@orca/process-host'
import { setTimeout as delay } from 'node:timers/promises'
import { historyScroll, realSessions } from './desktop.mjs'

process.env.ORCA_BACKGROUND_LAUNCH = '1'
const expected = ['U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7', 'U8', 'U9', 'I1', 'I2', 'I3']
const live = process.argv.includes('--live')
const git = (...args) => {
  const result = runProcessSync({ program: 'git', args, timeoutMs: 10000 })
  if (result.code !== 0 || result.timedOut || result.outputTruncated) {
    throw new Error('Cannot verify Git revision')
  }
  return result.stdout.trim()
}
const sha = git('rev-parse', 'HEAD')
const clean = () => git('status', '--porcelain') === '' && git('rev-parse', 'HEAD') === sha
const dirty = !clean()
const verify = process.argv.indexOf('--verify')
if (verify !== -1) {
  const report = JSON.parse(await readFile(process.argv[verify + 1], 'utf8'))
  const stale = dirty || report.sha !== sha
  const valid =
    !stale &&
    report.stale === false &&
    report.finished &&
    report.suiteVersion === 'roundtable-p0-v1' &&
    report.overall === 'Passed' &&
    report.expected === expected.length &&
    report.executed === expected.length &&
    report.passed === expected.length &&
    report.failed === 0 &&
    report.missing === 0 &&
    report.skipped === 0 &&
    report.results.length === expected.length &&
    expected.every((id) => report.results.some((row) => row.id === id && row.status === 'passed'))
  console.log(stale ? 'Stale' : valid ? 'Passed' : 'Failed', report.sha, report.timestamp)
  process.exit(valid ? 0 : 1)
}
const timestamp = new Date().toISOString()
const base = resolve('out/roundtable-reports')
await mkdir(base, { recursive: true })
const dir = await mkdtemp(join(base, `${sha.slice(0, 9)}-`))
const evidence = { dir }
const results = []
async function record(finished = false) {
  const count = (status) => results.filter((row) => row.status === status).length
  const missingIds = expected.filter((id) => !results.some((row) => row.id === id))
  const valid = !dirty && clean()
  const passed = count('passed')
  const failed = count('failed')
  const report = {
    sha,
    timestamp,
    suiteVersion: 'roundtable-p0-v1',
    expected: expected.length,
    executed: passed + failed,
    passed,
    failed,
    missing: missingIds.length,
    skipped: count('skipped'),
    missingIds,
    stale: !valid,
    finished,
    overall:
      finished &&
      valid &&
      live &&
      passed === expected.length &&
      missingIds.length === 0 &&
      results.length === expected.length
        ? 'Passed'
        : 'Failed',
    results
  }
  await writeFile(join(dir, 'report.json'), JSON.stringify(report, null, 2))
  return report
}
console.log(dir)
await record()
await import('../../../config/scripts/roundtable/build.mjs')
await build({
  stdin: {
    contents:
      "export { invariants } from './invariants.mjs'; export { persistence } from './persistence.mjs'",
    resolveDir: import.meta.dirname
  },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  packages: 'external',
  target: 'node24',
  outfile: join(dir, 'checks.cjs')
})
const {
  default: { invariants, persistence }
} = await import(pathToFileURL(join(dir, 'checks.cjs')).href)
const checks = { ...invariants, I1: realSessions, I2: persistence, I3: historyScroll }
for (const id of [...expected.slice(0, 9), 'I3', 'I1', 'I2']) {
  if (id === 'I1' && !live) {
    continue
  }
  if (typeof checks[id] !== 'function') {
    continue
  }
  const start = performance.now()
  const limit = new AbortController()
  evidence.signal = limit.signal
  try {
    const data = await Promise.race([
      checks[id](evidence),
      delay(id === 'I1' ? 310000 : 60000, undefined, { signal: limit.signal }).then(() => {
        throw new Error('Deadline exceeded')
      })
    ])
    results.push({ id, status: 'passed', data, ms: Math.round(performance.now() - start) })
  } catch (error) {
    results.push({
      id,
      status: 'failed',
      reason: String(error.message).slice(0, 800),
      ms: Math.round(performance.now() - start)
    })
  } finally {
    limit.abort()
  }
  console.log(results.at(-1))
  await record()
}
const report = await record(true)
console.log(
  report.overall,
  'Passed',
  report.passed,
  'Failed',
  report.failed,
  'Missing',
  report.missing,
  'Stale',
  report.stale
)
if (report.overall !== 'Passed') {
  process.exitCode = 1
}
