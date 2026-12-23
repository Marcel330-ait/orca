import assert from 'node:assert/strict'
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { runProcessSync } from '@orca/process-host'

function git(...args) {
  const result = runProcessSync({ program: 'git', args, timeoutMs: 15000 })
  assert.ok(result.code === 0 && !result.timedOut && !result.outputTruncated)
  return result.stdout.trim()
}

export async function experiment(suiteVersion, ids, run) {
  const timestamp = new Date().toISOString()
  const sha = git('rev-parse', 'HEAD')
  const clean = () => git('status', '--porcelain') === '' && git('rev-parse', 'HEAD') === sha
  assert.ok(clean(), 'Commit the candidate before running')
  assert.equal(new Set(ids).size, ids.length)
  const base = resolve('out/roundtable-reports')
  await mkdir(base, { recursive: true })
  const dir = await mkdtemp(join(base, `${suiteVersion}-`))
  console.log(dir)
  const results = []
  const record = async (finished = false) => {
    const passed = results.filter((r) => r.status === 'passed').length
    const missingIds = ids.filter((id) => !results.some((r) => r.id === id))
    const stale = !clean()
    const report = {
      suiteVersion,
      sha,
      timestamp,
      expected: ids.length,
      executed: results.length,
      passed,
      failed: results.length - passed,
      missing: missingIds.length,
      skipped: 0,
      missingIds,
      stale,
      finished,
      overall: finished && !stale && passed === ids.length ? 'Passed' : 'Failed',
      results
    }
    await writeFile(join(dir, 'report.json'), JSON.stringify(report, null, 2))
    return report
  }
  await record()
  async function check(id, task) {
    assert.ok(ids.includes(id) && !results.some((r) => r.id === id))
    try {
      const data = await task()
      results.push({ id, status: 'passed', data })
    } catch (error) {
      results.push({ id, status: 'failed', reason: String(error).slice(0, 1000) })
      throw error
    } finally {
      await record()
    }
  }
  await run({ dir, check })
  const report = await record(true)
  console.log(report.overall, report.passed, '/', report.expected, sha)
  assert.equal(report.overall, 'Passed')
}
