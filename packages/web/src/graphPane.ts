import { DEFAULT_SUBTITLE } from '@monorepo/web/src/cardSubtitle'
import type { SubtitleItemId } from '@monorepo/web/src/cardSubtitle'
import { DEFAULT_BLOCKER_DEPTHS } from '@monorepo/web/src/graphBlockers'
import type { BlockerDepths } from '@monorepo/web/src/graphBlockers'
import { EMPTY_GRAPH_HISTORY } from '@monorepo/web/src/graphHistory'
import type { GraphHistory } from '@monorepo/web/src/graphHistory'

// Where a Graph pane's canvas is panned to, relative to the root's card,
// so the view stays put while the graph changes around it (a task added,
// a title that wraps onto another line) and a split's new pane, whatever
// its size, shows the same place: `x` is how far the middle of the view
// is right of the middle of the root's card, `y` how far the top of the
// view is below the top of the root's card (negative: above it). In the
// graph's own units (pixels at 100%), so it means the same at every zoom
// (`graphZoom.ts`).
export type GraphPan = { x: number; y: number }

// The space around the drawing, in screen pixels at every zoom, and above
// the root's card when a root with nothing above it is picked: the root
// in view, centred, near the top (the user's default; `startView`)
export const GRAPH_MARGIN = 24

// Everything a Graph pane sets: the Graph view's state in the pane screen
// (`paneViews.ts`). Each pane has its own; a split copies it. Saved with
// the project's dashboard setup (`dashboardSetup/`), like the whole screen.
export type GraphPaneState = {
  // The id of the task the graph starts from, picked in the combobox;
  // `undefined`: none, the graph is empty. Kept while the task is gone or
  // its file can't be read (the graph is empty meanwhile), so a task that
  // comes back (a file being rewritten) is shown again.
  root: string | undefined
  // The items the nodes (task cards) show under their title, chosen with
  // the eye button
  subtitle: readonly SubtitleItemId[]
  // How far the graph follows blockers down and up from the root, chosen
  // with the Blockers control (start: all the way down, nothing above)
  blockers: BlockerDepths
  // `undefined`: where a newly picked root starts (`startView`), worked
  // out by the canvas once the graph is laid out, since it depends on the
  // rows above the root and the pane's height
  pan: GraphPan | undefined
  // The canvas's scale, 1 for 100% (`graphZoom.ts`), set by pinching,
  // Ctrl/Cmd + wheel and the zoom controls
  zoom: number
  // The roots shown before and, after going back, after this one, for the
  // Back and Forward buttons (`graphHistory.ts`); a split's new pane gets
  // a copy, so both can go back
  history: GraphHistory
}

// A new Graph: no root, the board's default subtitle, the start depths,
// at 100%, with no history
export const INITIAL_GRAPH_PANE: GraphPaneState = {
  root: undefined,
  subtitle: DEFAULT_SUBTITLE,
  blockers: DEFAULT_BLOCKER_DEPTHS,
  pan: undefined,
  zoom: 1,
  history: EMPTY_GRAPH_HISTORY,
}
