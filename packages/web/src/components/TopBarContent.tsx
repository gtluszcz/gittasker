import { use } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { TopBarSlotsContext } from '@monorepo/web/src/topBar'
import type { TopBarSlots } from '@monorepo/web/src/topBar'

// A page's content for the top bar, though the page renders it with the
// rest of its content: on the bar's left (`start`: the project page's way
// back, name and connection) or next to the theme picker (`end`: its
// profile switcher)
export function TopBarContent({
  side,
  children,
}: {
  side: keyof TopBarSlots
  children: ReactNode
}) {
  const slot = use(TopBarSlotsContext)[side]
  return slot === null ? null : createPortal(children, slot)
}
