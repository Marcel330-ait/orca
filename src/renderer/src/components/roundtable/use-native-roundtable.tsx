import { Suspense, useRef, useState } from 'react'
import { MessagesSquare } from 'lucide-react'
import { isPairedWebClientWindow } from '@/app-shell/chrome/desktop-window-chrome'
import { useLatchedOpen } from '@/app-shell/root-surfaces/use-latched-open'
import { lazyWithRetry as lazy } from '@/app-shell/startup/lazy-with-retry'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  isMainWindow,
  isSecondaryAppWindow
} from '@/lib/workspace/ownership/window-ownership-identity'
import type { RoundtableApi } from '../../../../shared/roundtable'
import { roomCopy } from './lab-language'

const NativeRoundtableDialog = lazy(() => import('./NativeRoundtableDialog'))

export function useNativeRoundtable() {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(false)
  const hasOpened = useLatchedOpen(open)
  const launcher = useRef<HTMLButtonElement>(null)
  const host: Window & { roundtable?: RoundtableApi } = globalThis.window
  const api = host?.roundtable
  if (!api || isPairedWebClientWindow() || isSecondaryAppWindow() || !isMainWindow()) {
    return { button: null, panel: null }
  }
  return {
    button: (
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            ref={launcher}
            type="button"
            data-testid="roundtable-open"
            className="titlebar-icon-button relative shrink-0"
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-label={roomCopy.zh.brand}
            onClick={() => setOpen(true)}
          >
            <MessagesSquare size={14} />
            {active && (
              <span
                aria-hidden="true"
                data-testid="roundtable-active"
                className="absolute top-0 right-0 size-1.5 rounded-full bg-theme-accent"
              />
            )}
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={6}>
          {roomCopy.zh.brand}
        </TooltipContent>
      </Tooltip>
    ),
    panel: hasOpened ? (
      <Suspense fallback={null}>
        <NativeRoundtableDialog
          api={api}
          open={open}
          onOpenChange={setOpen}
          onActive={setActive}
          launcher={launcher}
        />
      </Suspense>
    ) : null
  }
}
