import { createContext, useContext } from 'react'

// How the kanban board lays out its status columns: side by side, left to
// right, or stacked, top to bottom
export type BoardLayout = 'horizontal' | 'vertical'

export type BoardLayoutState = {
  layout: BoardLayout
  setLayout: (layout: BoardLayout) => void
}

// The board layout chosen in the board toolbar. Its state lives in `Root`
// (`pages/Root.tsx`), never stored anywhere (like the theme): navigating
// keeps it, a reload starts horizontal. In its own module so React hot
// reload keeps working for the pages.
export const BoardLayoutContext = createContext<BoardLayoutState | undefined>(
  undefined
)

export function useBoardLayout(): BoardLayoutState {
  const state = useContext(BoardLayoutContext)
  if (state === undefined) {
    throw new Error('useBoardLayout needs the BoardLayoutContext of Root')
  }
  return state
}
