import { createContext, useContext } from 'react'
import { DEFAULT_GROUPING } from '@monorepo/web/src/boardFields'
import type { BoardFieldId } from '@monorepo/web/src/boardFields'
import type { BoardFilter } from '@monorepo/web/src/boardFilters'
import type { BoardGrouping } from '@monorepo/web/src/boardGrouping'
import { DEFAULT_SUBTITLE } from '@monorepo/web/src/cardSubtitle'
import type { SubtitleItemId } from '@monorepo/web/src/cardSubtitle'
import type { ClosedColumns } from '@monorepo/web/src/closedColumns'

// How the kanban board lays out its columns: side by side, left to
// right, or stacked, top to bottom
export type BoardLayout = 'horizontal' | 'vertical'

// The filters a board pane has, for the project they were set on: another
// project starts with none
export type ProjectFilters = {
  projectId: string
  filters: readonly BoardFilter<BoardFieldId>[]
}

// Everything a board pane's toolbar sets: the board view's state in the
// pane screen (`paneViews.ts`). Each pane has its own, so two boards can
// show the same tasks differently; a split copies it. Never stored, like
// the whole screen (`Root`): navigating keeps it, a reload starts at
// `INITIAL_BOARD_PANE`.
export type BoardPaneState = {
  grouping: BoardGrouping<BoardFieldId>
  layout: BoardLayout
  subtitle: readonly SubtitleItemId[]
  filters: ProjectFilters | undefined
  // The columns closed with their chevrons (`closedColumns.ts`)
  closedColumns: ClosedColumns | undefined
}

// A new board: status columns with day sections, side by side, the
// default subtitle, no filters, every column open
export const INITIAL_BOARD_PANE: BoardPaneState = {
  grouping: DEFAULT_GROUPING,
  layout: 'horizontal',
  subtitle: DEFAULT_SUBTITLE,
  filters: undefined,
  closedColumns: undefined,
}

// The contexts below hand a board pane's settings to its toolbar and
// board. `BoardView` provides them from its pane's state, so every board
// component reads the settings of the pane it's in. In their own module so
// React hot reload keeps working for the components.

export type BoardLayoutState = {
  layout: BoardLayout
  setLayout: (layout: BoardLayout) => void
}

// The board layout chosen in the pane's board toolbar
export const BoardLayoutContext = createContext<BoardLayoutState | undefined>(
  undefined
)

export function useBoardLayout(): BoardLayoutState {
  const state = useContext(BoardLayoutContext)
  if (state === undefined) {
    throw new Error('useBoardLayout needs the BoardLayoutContext of BoardView')
  }
  return state
}

export type BoardGroupingState = {
  grouping: BoardGrouping<BoardFieldId>
  setGrouping: (grouping: BoardGrouping<BoardFieldId>) => void
}

// What the pane's board columns and sections group by, chosen in its
// board toolbar
export const BoardGroupingContext = createContext<
  BoardGroupingState | undefined
>(undefined)

export function useBoardGrouping(): BoardGroupingState {
  const state = useContext(BoardGroupingContext)
  if (state === undefined) {
    throw new Error(
      'useBoardGrouping needs the BoardGroupingContext of BoardView'
    )
  }
  return state
}

export type CardSubtitleState = {
  subtitle: readonly SubtitleItemId[]
  setSubtitle: (subtitle: readonly SubtitleItemId[]) => void
}

// The items the pane's task cards show under their title
// (`cardSubtitle.tsx`), chosen with the eye button of its controls row.
// Provided by every view with cards, from its pane's state: `BoardView`
// and `GraphView`.
export const CardSubtitleContext = createContext<CardSubtitleState | undefined>(
  undefined
)

export function useCardSubtitle(): CardSubtitleState {
  const state = useContext(CardSubtitleContext)
  if (state === undefined) {
    throw new Error(
      'useCardSubtitle needs the CardSubtitleContext of a view with cards'
    )
  }
  return state
}
