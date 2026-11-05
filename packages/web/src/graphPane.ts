import { DEFAULT_SUBTITLE } from '@monorepo/web/src/cardSubtitle'
import type { SubtitleItemId } from '@monorepo/web/src/cardSubtitle'
import { DEFAULT_LINK_SETTINGS } from '@monorepo/web/src/graphLinks'
import type { GraphLinkSettings } from '@monorepo/web/src/graphLinks'

// Where a Graph pane's canvas is panned to, relative to the root's card,
// so the view stays put while the graph changes around it (a task added,
// a title that wraps onto another line) and a split's new pane, whatever
// its size, shows the same place: `x` is how far the middle of the view
// is right of the middle of the root's card, `y` how far the top of the
// view is below the top of the root's card (negative: above it). In
// pixels; the canvas doesn't zoom.
export type GraphPan = { x: number; y: number }

// The space above the root's card when a root is picked: the root in view,
// centred, near the top (the user's default)
export const GRAPH_MARGIN = 24
export const START_PAN: GraphPan = { x: 0, y: -GRAPH_MARGIN }

// Everything a Graph pane sets: the Graph view's state in the pane screen
// (`paneViews.ts`). Each pane has its own; a split copies it. Never stored,
// like the whole screen (`Root`).
export type GraphPaneState = {
  // The id of the task the graph starts from, picked in the combobox;
  // `undefined`: none, the graph is empty. Kept while the task is gone or
  // its file can't be read (the graph is empty meanwhile), so a task that
  // comes back (a file being rewritten) is shown again.
  root: string | undefined
  // The items the nodes (task cards) show under their title, chosen with
  // the eye button
  subtitle: readonly SubtitleItemId[]
  // Which links the graph follows, and how deep, chosen with the Links
  // control (start: what each task lists, both kinds all the way)
  links: GraphLinkSettings
  pan: GraphPan
}

// A new Graph: no root, the board's default subtitle, the start link
// settings
export const INITIAL_GRAPH_PANE: GraphPaneState = {
  root: undefined,
  subtitle: DEFAULT_SUBTITLE,
  links: DEFAULT_LINK_SETTINGS,
  pan: START_PAN,
}
