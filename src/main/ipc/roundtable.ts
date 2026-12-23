import { registerLazyIpcHandleGroup } from './lazy-ipc-handle-group'

let shutdown: (() => Promise<void>) | undefined
let closed = false

export function registerRoundtableIpcHandlers(): void {
  registerLazyIpcHandleGroup(['roundtable:read', 'roundtable:dispatch'], async (ipc) => {
    const { installNativeRoundtable } = await import('../roundtable/native')
    if (closed) {
      throw new Error('Roundtable is closing.')
    }
    shutdown = installNativeRoundtable(ipc)
  })
}

export function shutdownRoundtable(): Promise<void> {
  closed = true
  return shutdown?.() ?? Promise.resolve()
}
