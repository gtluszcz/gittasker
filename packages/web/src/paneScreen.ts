import { createContext, useContext } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import type { PaneNode, PaneSizes } from '@monorepo/web/src/paneTree'
import type { PaneContent } from '@monorepo/web/src/paneViews'

// The project page's screen of panes (`paneTree.ts`), each pane showing a
// view (`paneViews.ts`) with that view's state
export type PaneScreen = PaneNode<PaneContent>

export type PaneScreenState = {
  screen: PaneScreen
  setScreen: Dispatch<SetStateAction<PaneScreen>>
}

// The screen's state lives in `Root` (`pages/Root.tsx`), never stored
// anywhere (like the theme): navigating, to another project too, keeps
// the arrangement and every pane's settings, and a reload starts with one
// board pane. In its own module so React hot reload keeps working for the
// pages.
export const PaneScreenContext = createContext<PaneScreenState | undefined>(
  undefined
)

export function usePaneScreen(): PaneScreenState {
  const state = useContext(PaneScreenContext)
  if (state === undefined) {
    throw new Error('usePaneScreen needs the PaneScreenContext of Root')
  }
  return state
}

// Where a pane's view puts its toolbar: the free space in the pane's
// header, between the view picker and the pane's controls (`PaneToolbar`).
// `null` until the header has rendered.
export const PaneToolbarSlotContext = createContext<HTMLElement | null>(null)

// A pane's minimum size (while the screen has room: `layoutPanes`), and
// the gap between panes, which is the divider. A board column is 16rem
// wide, so the minimum width fits one with the board's padding.
export const PANE_SIZES: PaneSizes = {
  minWidth: 288,
  minHeight: 160,
  divider: 8,
}
