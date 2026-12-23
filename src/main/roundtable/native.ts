import { app, dialog, type IpcMainInvokeEvent, type WebContents, type WebFrameMain } from 'electron'
import { mkdtemp, rmdir } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Room, State } from '../../shared/roundtable'
import type { IpcHandleRegistrar } from '../ipc/lazy-ipc-handle-group'
import { isFullTrustRendererSender } from '../ipc/renderer-requests/main-renderer-sender-trust'
import { mainProcessState } from '../startup/main-process-state'
import { isBackgroundLaunch } from '../window/activation/foreground-activation-policy'
import { mainWindow, mainWindowWebContents } from '../window/app-window-registry'
import { desktopRendererHtmlPath } from '../window/desktop-bundle-paths'
import { isRendererDocumentNavigation } from '../window/security/renderer-document-navigation'
import { exportRoom } from './archive'
import { codexProvider } from './codex'
import { openLab } from './lab'

function trusted(sender: WebContents, frame: WebFrameMain): boolean {
  try {
    if (
      sender !== mainWindowWebContents() ||
      !isFullTrustRendererSender(sender) ||
      frame.detached ||
      frame !== sender.mainFrame ||
      sender.isCrashed()
    ) {
      return false
    }
    const expected =
      !app.isPackaged && process.env.ELECTRON_RENDERER_URL
        ? process.env.ELECTRON_RENDERER_URL
        : pathToFileURL(desktopRendererHtmlPath('index.html')).href
    const url = sender.getURL()
    return (
      frame.url === url &&
      isRendererDocumentNavigation(expected, url) &&
      new URL(url).pathname === new URL(expected).pathname
    )
  } catch {
    return false
  }
}

async function startLab(
  directory: string,
  current: () => boolean,
  publish: (state: State) => void
) {
  const archive = join(directory, 'roundtable-v1.json')
  let exporting: Promise<void> | undefined
  async function save(room: Room) {
    const parent = mainWindow()
    if (!current() || isBackgroundLaunch() || !parent?.isVisible()) {
      throw new Error('Export requires a visible save dialog.')
    }
    const { canceled, filePath } = await dialog.showSaveDialog(parent, {
      defaultPath: `Roundtable-${room.id}.json`,
      filters: [{ name: 'JSON', extensions: ['json'] }]
    })
    if (!canceled && filePath && current()) {
      await exportRoom(filePath, room, archive)
    }
  }

  const cwd = await mkdtemp(join(app.getPath('temp'), 'orca-roundtable-')).catch(() => {
    throw new Error('Roundtable could not create a temporary directory.')
  })
  const removeTemp = () => rmdir(cwd).catch(() => undefined)
  try {
    const invoke = codexProvider(cwd)
    const lab = await openLab(
      archive,
      async (input) => {
        if (!current()) {
          throw new Error('Roundtable is closing.')
        }
        return invoke(input)
      },
      publish,
      async (room) => {
        if (exporting) {
          throw new Error('An export is already in progress.')
        }
        exporting = save(room)
        try {
          await exporting
        } catch {
          throw new Error('Export failed. Choose a writable file outside the archive.')
        } finally {
          exporting = undefined
        }
      }
    )
    return {
      read: lab.read,
      dispatch: lab.dispatch,
      async close() {
        try {
          await Promise.all([lab.close(), exporting?.catch(() => undefined)])
        } finally {
          await removeTemp()
        }
      }
    }
  } catch {
    await removeTemp()
    throw new Error('Roundtable could not initialize.')
  }
}

type Owner = {
  frame: WebFrameMain
  directory: string
  lab: ReturnType<typeof startLab>
  retire: () => void
}

export function installNativeRoundtable(ipc: IpcHandleRegistrar): () => Promise<void> {
  let active: Owner | undefined
  let draining = Promise.resolve()
  let closed = false

  function attach(sender: WebContents, frame: WebFrameMain, directory: string): Owner {
    const current = () =>
      active === owner &&
      !closed &&
      mainProcessState.activeOrcaProfile?.profileDirectory === directory &&
      trusted(sender, frame)

    const publish = (state: State) => {
      if (current()) {
        try {
          frame.send('roundtable:changed', state)
        } catch {
          retire()
        }
      }
    }
    function retire() {
      if (active !== owner) {
        return
      }
      active = undefined
      sender.off('did-navigate', retire)
      sender.off('render-process-gone', retire)
      sender.off('destroyed', retire)
      // A replacement document must not load the profile before the previous writer drains.
      draining = owner.lab.then(
        (lab) => lab.close(),
        () => undefined
      )
      void draining.catch(() => console.error('[roundtable] Archive shutdown failed.'))
    }
    const owner: Owner = {
      frame,
      directory,
      retire,
      lab: draining.then(() => {
        if (!current()) {
          throw new Error('Roundtable is closing.')
        }
        return startLab(directory, current, publish)
      })
    }
    active = owner
    // Failed or vetoed navigations leave the current document and its subscriptions alive.
    sender.once('did-navigate', retire)
    sender.once('render-process-gone', retire)
    sender.once('destroyed', retire)
    void owner.lab.catch(retire)
    return owner
  }

  async function access(event: IpcMainInvokeEvent, action: 'read' | 'dispatch', command?: unknown) {
    const { sender, senderFrame } = event
    const directory = mainProcessState.activeOrcaProfile?.profileDirectory
    if (
      closed ||
      !directory ||
      (action === 'dispatch' && mainProcessState.isQuitting) ||
      !senderFrame ||
      !trusted(sender, senderFrame)
    ) {
      throw new Error('Roundtable requires the main Orca window.')
    }
    if (active && (active.frame !== senderFrame || active.directory !== directory)) {
      active.retire()
    }
    const owner = active ?? attach(sender, senderFrame, directory)
    const lab = await owner.lab
    if (
      active !== owner ||
      (action === 'dispatch' && mainProcessState.isQuitting) ||
      mainProcessState.activeOrcaProfile?.profileDirectory !== directory ||
      !trusted(sender, senderFrame)
    ) {
      throw new Error('Roundtable is closing.')
    }
    return action === 'read' ? lab.read() : lab.dispatch(command)
  }

  ipc.handle('roundtable:read', (event) => access(event, 'read'))
  ipc.handle('roundtable:dispatch', (event, command: unknown) => access(event, 'dispatch', command))
  return () => {
    closed = true
    active?.retire()
    return draining
  }
}
