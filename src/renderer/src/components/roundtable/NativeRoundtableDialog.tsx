import { useEffect, type RefObject } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import type { RoundtableApi } from '../../../../shared/roundtable'
import { roomCopy, type LabLanguage } from './lab-language'
import { nativeCopy } from './native-copy'
import { Roundtable } from './Roundtable'

type Controls = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onActive: (active: boolean) => void
  launcher: RefObject<HTMLButtonElement | null>
}

function Frame({
  open,
  onOpenChange,
  onActive,
  launcher,
  active,
  pending,
  busy,
  language,
  children
}: Controls & {
  active: boolean
  pending: boolean
  busy: boolean
  language: LabLanguage
  children: React.ReactNode
}): React.JSX.Element {
  const copy = nativeCopy[language]
  useEffect(() => {
    onActive(active)
  }, [active, onActive])
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next || (!pending && !busy)) {
          onOpenChange(next)
        }
      }}
    >
      <DialogContent
        lang={language}
        data-testid="roundtable-dialog"
        surface="opaque-panel"
        closeButtonVariant="minimize"
        busy={pending || busy}
        className="h-[min(880px,calc(100dvh-5rem))] w-[min(1344px,calc(100vw-2rem))] max-w-none grid-rows-[auto_minmax(0,1fr)] overflow-hidden sm:max-w-none"
        onCloseAutoFocus={(event) => {
          if (launcher.current?.isConnected) {
            event.preventDefault()
            launcher.current.focus({ preventScroll: true })
          }
        }}
      >
        <div className="flex min-h-12 items-center border-b px-5 py-2 pr-12">
          <DialogTitle className="sr-only">{roomCopy[language].brand}</DialogTitle>
          <DialogDescription size="compact" role="status" data-testid="roundtable-notice">
            {pending ? copy.pending : copy.idle}
          </DialogDescription>
        </div>
        <div className="scrollbar-sleek min-h-0 min-w-0 overflow-auto">
          <div className="h-full min-h-[460px] min-w-[760px]">{children}</div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default function NativeRoundtableDialog({
  api,
  ...controls
}: Controls & {
  api: RoundtableApi
}): React.JSX.Element {
  return (
    <Roundtable
      api={api}
      frame={(content, language, state, busy) => {
        const current = state?.rooms[0]
        const active = Boolean(current && current.status !== 'stopped')
        const pending =
          active &&
          Boolean(
            current?.deliveries.some(
              ({ status }) => status === 'queued' || status === 'starting' || status === 'received'
            )
          )
        return (
          <Frame {...controls} language={language} active={active} pending={pending} busy={busy}>
            {content}
          </Frame>
        )
      }}
    />
  )
}
