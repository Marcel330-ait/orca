import { createRoot } from 'react-dom/client'
import '../roundtable/lab.css'
import { TooltipProvider } from './components/ui/tooltip'
import { Roundtable } from './components/roundtable/Roundtable'
import type { RoundtableApi } from '../../shared/roundtable'

declare const window: Window & { roundtable: RoundtableApi }

const scheme = window.matchMedia('(prefers-color-scheme: dark)')
function applyTheme() {
  document.documentElement.classList.toggle('dark', scheme.matches)
}
applyTheme()
scheme.addEventListener('change', applyTheme)
const root = document.getElementById('root')
if (root) {
  createRoot(root).render(
    <TooltipProvider>
      <Roundtable api={window.roundtable} />
    </TooltipProvider>
  )
}
