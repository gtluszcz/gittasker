import { use } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { PaneToolbarSlotContext } from '@monorepo/web/src/paneScreen'

// A view's controls, drawn in their own row under its pane's header,
// though the view renders them with the rest of its content: React
// context and events follow the view, not the row
export function PaneToolbar({ children }: { children: ReactNode }) {
  const slot = use(PaneToolbarSlotContext)
  return slot === null ? null : createPortal(children, slot)
}
