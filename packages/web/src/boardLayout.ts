import { createContext, useContext } from 'react'
import type { BoardFieldId } from '@monorepo/web/src/boardFields'
import type { BoardGrouping } from '@monorepo/web/src/boardGrouping'
import type { SubtitleItemId } from '@monorepo/web/src/cardSubtitle'

// How the kanban board lays out its columns: side by side, left to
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

export type BoardGroupingState = {
  grouping: BoardGrouping<BoardFieldId>
  setGrouping: (grouping: BoardGrouping<BoardFieldId>) => void
}

// What the board's columns and sections group by, chosen in the board
// toolbar. Like the layout: state in `Root`, never stored, so navigating
// keeps it and a reload starts at `DEFAULT_GROUPING` (`boardFields.ts`).
export const BoardGroupingContext = createContext<
  BoardGroupingState | undefined
>(undefined)

export function useBoardGrouping(): BoardGroupingState {
  const state = useContext(BoardGroupingContext)
  if (state === undefined) {
    throw new Error('useBoardGrouping needs the BoardGroupingContext of Root')
  }
  return state
}

export type CardSubtitleState = {
  subtitle: readonly SubtitleItemId[]
  setSubtitle: (subtitle: readonly SubtitleItemId[]) => void
}

// The items task cards show under their title (`cardSubtitle.tsx`),
// chosen with the board toolbar's eye button. Like the layout: state in
// `Root`, never stored, so navigating keeps it and a reload starts at
// `DEFAULT_SUBTITLE`.
export const CardSubtitleContext = createContext<CardSubtitleState | undefined>(
  undefined
)

export function useCardSubtitle(): CardSubtitleState {
  const state = useContext(CardSubtitleContext)
  if (state === undefined) {
    throw new Error('useCardSubtitle needs the CardSubtitleContext of Root')
  }
  return state
}
