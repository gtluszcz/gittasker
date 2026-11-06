import type { ComponentType } from 'react'
import { INITIAL_BOARD_PANE } from '@monorepo/web/src/boardLayout'
import { BoardView } from '@monorepo/web/src/components/BoardView'
import { GraphView } from '@monorepo/web/src/components/GraphView'
import { INITIAL_GRAPH_PANE } from '@monorepo/web/src/graphPane'

// The views a pane can show, picked in the pane's header. Each view is
// defined once, in `PANE_VIEWS`: the picker, the panes and splitting all
// work from that list, so adding a view is one entry there (with the
// component that draws it).

// What a view's component gets: its pane's state for the view, and a way
// to change it (from the state it has then). The state is the view's own
// settings, kept by the pane screen: a split copies it to the new pane,
// and it's saved with the project's dashboard setup (`dashboardSetup/`,
// which has the stored form of each view's state).
export type PaneViewProps<State> = {
  state: State
  setState: (change: (state: State) => State) => void
}

export type PaneView<State> = {
  // Its name in the view picker
  name: string
  // A pane's state when it switches to the view
  initialState: State
  // Draws the view: its controls, if it has any, with `PaneToolbar` (the
  // pane shows them in a row under its header, which the pane owns), and
  // its content, which fills the rest of the pane and scrolls itself.
  // Every view gets the same frame.
  Component: ComponentType<PaneViewProps<State>>
}

// A view with its own state type
function definePaneView<State>(view: PaneView<State>): PaneView<State> {
  return view
}

export const PANE_VIEWS = {
  board: definePaneView({
    name: 'Board',
    initialState: INITIAL_BOARD_PANE,
    Component: BoardView,
  }),
  graph: definePaneView({
    name: 'Graph',
    initialState: INITIAL_GRAPH_PANE,
    Component: GraphView,
  }),
}

export type PaneViewId = keyof typeof PANE_VIEWS

// In the view picker's order
export const PANE_VIEW_IDS = Object.keys(PANE_VIEWS) as PaneViewId[]

type StateOf<Id extends PaneViewId> = (typeof PANE_VIEWS)[Id]['initialState']

// What a pane shows: a view, and the pane's state for it
export type PaneContent = {
  [Id in PaneViewId]: { view: Id; state: StateOf<Id> }
}[PaneViewId]

// A pane showing `view` from the start
export function viewContent(view: PaneViewId): PaneContent {
  return { view, state: PANE_VIEWS[view].initialState } as PaneContent
}

// What a pane shows after picking `view` in its picker: the same if it
// shows it already, otherwise the view from the start
export function switchView(content: PaneContent, view: PaneViewId) {
  return showsView(content, view) ? content : viewContent(view)
}

// Whether a pane shows `view`
export function showsView(content: PaneContent, view: string): boolean {
  return content.view === view
}

// The project page's first pane
export const INITIAL_PANE: PaneContent = viewContent('board')
