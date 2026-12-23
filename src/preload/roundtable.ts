import { contextBridge, ipcRenderer } from 'electron'
import type { RoundtableApi, State } from '../shared/roundtable'

const api: RoundtableApi = {
  read: () => ipcRenderer.invoke('roundtable:read'),
  dispatch: (command) => ipcRenderer.invoke('roundtable:dispatch', command),
  subscribe(listener) {
    const changed = (_event: unknown, state: State) => listener(state)
    ipcRenderer.on('roundtable:changed', changed)
    return () => ipcRenderer.removeListener('roundtable:changed', changed)
  }
}

if (process.contextIsolated && process.isMainFrame) {
  contextBridge.exposeInMainWorld('roundtable', api)
}
