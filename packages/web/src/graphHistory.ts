import type { GraphPan } from '@monorepo/web/src/graphPane'

// A Graph pane's history of roots, like a browser tab's history of pages:
// the roots it showed before the current one, to go back to, and, after
// going back, the ones it came back from, to go forward to again. Part of
// the pane's state (`GraphPaneState`), so a split copies it and it's saved
// with the rest of the setup. Pure.

// A root the pane showed, and where its view was when it was left (the
// pan, relative to the root's card), so going back to it shows it as it
// was, like a browser restoring the scroll. `root` is `undefined` for the
// empty graph (the root cleared), so Back brings the root back.
export type GraphHistoryEntry = {
  root: string | undefined
  // `undefined`: the root's start view (`startView`)
  pan: GraphPan | undefined
}

// The entries around the current root (which is the pane's own `root` and
// `pan`, not kept here): `back` oldest first, so the last is the one Back
// goes to; `forward` nearest first, so the first is the one Forward goes
// to
export type GraphHistory = {
  back: readonly GraphHistoryEntry[]
  forward: readonly GraphHistoryEntry[]
}

export const EMPTY_GRAPH_HISTORY: GraphHistory = { back: [], forward: [] }

// The most entries a history holds, the current one included; past it,
// the oldest are dropped
export const GRAPH_HISTORY_LIMIT = 50

// A new root picked (in the combobox, from a card, or the root cleared),
// leaving `current`: `current` goes on the back list, and the forward
// entries are dropped, as in a browser. `undefined` when the root is the
// current one: that changes nothing.
export function pushRoot(
  history: GraphHistory,
  current: GraphHistoryEntry,
  root: string | undefined
): GraphHistory | undefined {
  if (root === current.root) return undefined
  return {
    back: [...history.back, current].slice(-(GRAPH_HISTORY_LIMIT - 1)),
    forward: [],
  }
}

// One step back or forward from `current`: the entry to show, and the
// history around it (`current` moved to the other side), or `undefined`
// when there's nothing that way
export function goBack(
  history: GraphHistory,
  current: GraphHistoryEntry
): { entry: GraphHistoryEntry; history: GraphHistory } | undefined {
  const entry = history.back.at(-1)
  if (entry === undefined) return undefined
  return {
    entry,
    history: {
      back: history.back.slice(0, -1),
      forward: [current, ...history.forward],
    },
  }
}

export function goForward(
  history: GraphHistory,
  current: GraphHistoryEntry
): { entry: GraphHistoryEntry; history: GraphHistory } | undefined {
  const entry = history.forward[0]
  if (entry === undefined) return undefined
  return {
    entry,
    history: {
      back: [...history.back, current],
      forward: history.forward.slice(1),
    },
  }
}
