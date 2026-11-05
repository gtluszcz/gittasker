import { use } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { TopBarSlotContext } from '@monorepo/web/src/topBar'

// A page's content for the top bar's left side (the project page: the way
// back, the project's name and the connection), though the page renders
// it with the rest of its content
export function TopBarContent({ children }: { children: ReactNode }) {
  const slot = use(TopBarSlotContext)
  return slot === null ? null : createPortal(children, slot)
}
