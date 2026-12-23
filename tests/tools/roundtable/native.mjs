import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { _electron as electron, expect } from '@playwright/test'
import { build } from 'esbuild'
import { runProcess } from '@orca/process-host'
import { historyScroll } from './desktop.mjs'
import { experiment } from './evidence.mjs'

const expected = [
  'U1',
  'U2',
  'U3',
  'U4',
  'U5',
  'U6',
  'U7',
  'U8',
  'U9',
  'I2',
  'I3',
  'N1',
  'N2',
  'N3',
  'N4',
  'N5',
  'N6',
  'N7'
]
const viewport = { width: 1280, height: 820 }

async function desktop(dir, closeElectronAppForE2E, work) {
  const home = join(dir, 'home')
  const userData = join(dir, 'data')
  const env = {
    ...process.env,
    HOME: home,
    USERPROFILE: home,
    APPDATA: join(home, 'AppData', 'Roaming'),
    LOCALAPPDATA: join(home, 'AppData', 'Local'),
    TEMP: join(dir, 'tmp'),
    TMP: join(dir, 'tmp'),
    CODEX_HOME: join(home, '.codex'),
    ORCA_DEV_USER_DATA_PATH: userData,
    ORCA_BACKGROUND_LAUNCH: '1',
    ORCA_E2E_HEADLESS: '1',
    NODE_ENV: 'development'
  }
  for (const key of [
    'ELECTRON_RUN_AS_NODE',
    'ELECTRON_RENDERER_URL',
    'ORCA_E2E_USER_DATA_DIR',
    'OPENAI_API_KEY',
    'CODEX_API_KEY',
    'CODEX_ACCESS_TOKEN',
    'ORCA_USER_DATA_PATH'
  ]) {
    delete env[key]
  }
  for (const path of [userData, env.APPDATA, env.LOCALAPPDATA, env.TEMP, env.CODEX_HOME]) {
    await mkdir(path, { recursive: true })
  }
  const app = await electron.launch({
    args: [resolve('.'), `--user-data-dir=${userData}`],
    env,
    timeout: 40000
  })
  const errors = []
  try {
    const page = await app.firstWindow({ timeout: 40000 })
    page.on('pageerror', (e) => errors.push(e.message))
    await page.setViewportSize(viewport)
    page.setDefaultTimeout(15000)
    const id = (name) => page.getByTestId(name)
    const open = () => id('roundtable-open').click()
    const read = () => page.evaluate(async () => (await window.roundtable.read()).rooms)
    const current = async () => (await read())[0]
    const stop = async () => {
      await id('stop').click()
      await id('confirm-stop').click()
      await expect(id('new-room')).toBeEnabled()
    }
    const send = async (text) => {
      assert.equal((await current()).status, 'paused')
      await id('composer').fill(text)
      await id('send').click()
      await expect(id('composer')).toHaveValue('')
    }
    const archive = join(userData, 'profiles', 'local-default', 'roundtable-v1.json')
    await id('roundtable-open').waitFor({ timeout: 45000 })
    const host = await app.evaluate(({ app, BrowserWindow }) => ({
      profile: app.getPath('userData'),
      visible: BrowserWindow.getAllWindows().some((w) => w.isVisible())
    }))
    assert.deepEqual(host, { profile: userData, visible: false })
    await work({ app, page, id, open, read, current, stop, send, archive })
    assert.deepEqual(errors, [])
  } finally {
    const proc = app.process()
    await closeElectronAppForE2E(app, { cleanupDaemonsForUserDataDir: userData })
    assert.equal(proc.exitCode, 0)
  }
}

async function nativeChecks({ dir, check }, fixture, close) {
  const shot = (page, file) => page.screenshot({ path: join(dir, file), animations: 'disabled' })
  const title = '四人讨论 · 演示数据'
  const input = '@all 如何减少例会？'
  let last
  await desktop(dir, close, async ({ app, page, id, open, read, current, stop, send, archive }) => {
    await check('N1', async () => {
      assert.ok(fixture.deliveries.every((d) => d.receipt.model === '演示数据'))
      const seed = {
        ...fixture,
        setup: { ...fixture.setup, title: '减少例会 · 演示数据' },
        status: 'stopped'
      }
      await writeFile(archive, JSON.stringify({ version: 1, rooms: [seed] }), { flag: 'wx' })
      await shot(page, 'native-entry.png')
      await open()
      await expect(id('roundtable-dialog')).toBeVisible()
      await expect(id('transcript').locator('article')).toHaveCount(5)
      assert.deepEqual(await read(), [seed])
      await shot(page, 'native-history.png')
      return { viewport, fixture: true }
    })
    await check('N2', async () => {
      const rejection = await app.evaluate(async ({ BrowserWindow }, preload) => {
        const other = new BrowserWindow({
          show: false,
          focusable: false,
          skipTaskbar: true,
          webPreferences: { preload, contextIsolation: true, sandbox: true, nodeIntegration: false }
        })
        try {
          await other.loadURL('data:text/html,<main></main>')
          return await other.webContents.executeJavaScript(
            'window.roundtable.read().then(()=>false, e=>String(e).includes("requires the main Orca window"))'
          )
        } finally {
          other.destroy()
        }
      }, resolve('out/preload/index.js'))
      assert.equal(rejection, true)
      const before = await read()
      await assert.rejects(
        page.evaluate(() => window.roundtable.dispatch({ type: 'create', setup: {} }))
      )
      await assert.rejects(
        page.evaluate(
          (roomId) => window.roundtable.dispatch({ type: 'export', roomId }),
          before[0].id
        ),
        /Export failed/
      )
      assert.deepEqual(await read(), before)
      return { foreignWindowDenied: true, invalidCommandDenied: true, hiddenExportDenied: true }
    })
    await check('N3', async () => {
      await id('new-room').click()
      await id('title').fill(title)
      await id('add-member').click()
      await id('add-member').click()
      await id('discussion').click()
      await id('concurrency').fill('4')
      await shot(page, 'native-setup.png')
      await id('create').click()
      await id('composer').fill(input)
      await id('roundtable-dialog').locator('[data-slot=dialog-close]').click()
      await expect(id('roundtable-dialog')).toBeHidden()
      await expect(id('roundtable-active')).toBeVisible()
      await open()
      await expect(id('composer')).toHaveValue(input)
      await id('pause').click()
      await id('resume').waitFor()
      return { draftRetained: true }
    })
    await check('N4', async () => {
      await send(input)
      await send('@青禾 请补充')
      const room = await current()
      assert.equal(room.setup.mode, 'discussion')
      assert.equal(room.setup.concurrency, 4)
      assert.equal(room.setup.rounds, 2)
      assert.equal(room.deliveries.length, 9)
      assert.deepEqual(
        room.posts[0].recipients,
        room.members.map((m) => m.id)
      )
      assert.deepEqual(room.posts[1].recipients, [room.members[1].id])
      assert.ok(room.deliveries.every((d) => d.status === 'queued' && !d.startedAt && !d.receipt))
      await page.keyboard.press('Escape')
      await expect(id('roundtable-dialog')).toBeVisible()
      await expect(id('roundtable-dialog').locator('[data-slot=dialog-close]')).toHaveCount(0)
      await shot(page, 'native-queue.png')
      return { queued: 9, started: 0 }
    })
    await check('N5', async () => {
      await page.setViewportSize({ width: 900, height: 650 })
      await expect(id('stop')).toBeInViewport()
      await page.setViewportSize({ width: 600, height: 400 })
      await stop()
      const room = await current()
      assert.equal(room.status, 'stopped')
      assert.ok(
        room.deliveries.every((d) => d.status === 'cancelled' && !d.receipt && !d.startedAt)
      )
      await page.setViewportSize(viewport)
      return { cancelled: room.deliveries.length, smallWindowStop: true }
    })
    await check('N6', async () => {
      await id('new-room').click()
      await id('title').fill('重载测试 · 演示数据')
      await id('create').click()
      await id('pause').click()
      await id('resume').waitFor()
      await send('@all 重载后不再派发')
      const before = await current()
      assert.equal(before.deliveries.length, 2)
      await page.reload()
      await open()
      await expect(id('new-room')).toBeEnabled()
      last = await read()
      assert.equal(last[0].id, before.id)
      assert.equal(last[0].status, 'stopped')
      assert.equal(last[0].deliveries.length, 2)
      assert.ok(last[0].deliveries.every((d) => d.status === 'cancelled' && !d.receipt))
      assert.deepEqual(JSON.parse(await readFile(archive, 'utf8')), { version: 1, rooms: last })
      return { reload: true, rooms: last.length }
    })
  })
  await check('N7', async () => {
    await desktop(dir, close, async ({ open, read, id }) => {
      await open()
      await expect(id('new-room')).toBeEnabled()
      assert.equal(last.length, 3)
      assert.deepEqual(await read(), last)
      await expect(id('transcript')).toContainText('重载后不再派发')
    })
    return { restart: true, rooms: last.length }
  })
}

process.env.ORCA_BACKGROUND_LAUNCH = '1'
await experiment('native-offline-v1', expected, async ({ dir, check }) => {
  const env = { ...process.env }
  delete env.ORCA_ELECTRON_VITE_TARGET
  const built = await runProcess({
    program: process.execPath,
    args: ['config/scripts/desktop-build/execution/run-electron-vite-build.mjs'],
    env,
    timeoutMs: 900000,
    maxOutputBytes: 16000000
  })
  await writeFile(join(dir, 'desktop-build.log'), built.stdout + built.stderr)
  assert.ok(built.code === 0 && !built.timedOut && !built.outputTruncated, 'Desktop build failed')
  await import('../../../config/scripts/roundtable/build.mjs')
  const outfile = join(dir, 'checks.cjs')
  await build({
    stdin: {
      contents:
        "export { invariants } from './invariants.mjs'; export { persistence } from './persistence.mjs'; export { closeElectronAppForE2E } from '../../e2e/desktop/electron-fixtures/electron-process-shutdown.ts'",
      resolveDir: import.meta.dirname
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    packages: 'external',
    target: 'node24',
    outfile
  })
  const {
    default: { invariants, persistence, closeElectronAppForE2E }
  } = await import(pathToFileURL(outfile).href)
  const evidence = { dir, signal: AbortSignal.timeout(150000) }
  for (const id of expected.slice(0, 9)) {
    await check(id, () => invariants[id](evidence))
  }
  await check('I2', () => persistence(evidence))
  await check('I3', () => historyScroll(evidence))
  evidence.signal.throwIfAborted()
  await nativeChecks({ dir, check }, evidence.fixtureRoom, closeElectronAppForE2E)
})
