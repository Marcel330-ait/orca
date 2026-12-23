import { app, BrowserWindow, dialog, ipcMain, type IpcMainInvokeEvent } from 'electron'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mkdir, mkdtemp, rmdir } from 'node:fs/promises'
import {
  applyBackgroundActivationPolicy,
  isBackgroundLaunch
} from '../window/activation/foreground-activation-policy'
import { openLab } from './lab'
import { codexProvider } from './codex'
import { exportRoom } from './archive'

async function start(): Promise<void> {
  const background = isBackgroundLaunch()
  applyBackgroundActivationPolicy()
  const directory =
    app.commandLine.getSwitchValue('user-data-dir') ||
    join(app.getPath('appData'), 'Orca Roundtable')
  app.setPath('userData', directory)
  if (!app.requestSingleInstanceLock()) {
    app.quit()
    return
  }
  await app.whenReady()
  await mkdir(directory, { recursive: true })
  const cwd = await mkdtemp(join(app.getPath('temp'), 'orca-roundtable-'))
  const archive = join(directory, 'roundtable-v1.json')
  const page = join(__dirname, 'renderer', 'index.html')
  const url = pathToFileURL(page).href
  const win = new BrowserWindow({
    title: 'Roundtable',
    width: 1280,
    height: 820,
    useContentSize: true,
    minWidth: 860,
    minHeight: 600,
    autoHideMenuBar: true,
    show: !background,
    focusable: !background,
    skipTaskbar: background,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      preload: join(__dirname, 'preload.cjs'),
      backgroundThrottling: !background
    }
  })
  const contents = win.webContents
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('will-navigate', (event) => event.preventDefault())
  contents.session.setPermissionRequestHandler((_sender, _request, answer) => answer(false))
  function trusted(event: IpcMainInvokeEvent) {
    if (
      contents.isDestroyed() ||
      event.sender !== contents ||
      event.senderFrame !== contents.mainFrame ||
      contents.getURL() !== url
    ) {
      throw new Error('Untrusted frame')
    }
  }

  const lab = await openLab(
    archive,
    codexProvider(cwd),
    (state) => {
      try {
        if (!contents.isDestroyed() && contents.getURL() === url) {
          contents.send('roundtable:changed', state)
        }
      } catch {
        queueMicrotask(() => app.quit())
      }
    },
    async (room) => {
      if (background) {
        throw new Error('Export requires a visible save dialog')
      }
      const { canceled, filePath } = await dialog.showSaveDialog(win, {
        defaultPath: `Roundtable-${room.id}.json`,
        filters: [{ name: 'JSON', extensions: ['json'] }]
      })
      if (canceled || !filePath) {
        return
      }
      await exportRoom(filePath, room, archive).catch(() => {
        throw new Error('导出失败，请选择存档以外的可写文件。')
      })
    }
  )
  ipcMain.handle('roundtable:read', (event) => {
    trusted(event)
    return lab.read()
  })
  ipcMain.handle('roundtable:dispatch', (event, command: unknown) => {
    trusted(event)
    return lab.dispatch(command)
  })
  let exiting = false
  let cleaned = false
  app.on('before-quit', (event) => {
    if (cleaned) {
      return
    }
    event.preventDefault()
    if (exiting) {
      return
    }
    exiting = true
    void lab.close().finally(async () => {
      await rmdir(cwd).catch(() => undefined)
      cleaned = true
      app.quit()
    })
  })
  win.on('closed', () => app.quit())
  contents.on('render-process-gone', () => app.quit())
  await win.loadFile(page)
}

void start().catch(() => {
  console.error('Roundtable could not start. Check the profile and the built desktop files.')
  app.exit(1)
})
