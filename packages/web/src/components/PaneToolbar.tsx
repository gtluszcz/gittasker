import { use } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { PaneToolbarSlotContext } from '@monorepo/web/src/paneScreen'

// A view's toolbar, drawn in its pane's header (between the view picker
// and the pane's controls), though the view renders it with the rest of
// its content: React context and events follow the view, not the header
export function PaneToolbar({ children }: { children: ReactNode }) {
  const slot = use(PaneToolbarSlotContext)
  return slot === null ? null : createPortal(children, slot)
}
