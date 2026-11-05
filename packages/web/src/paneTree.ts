// The project page's screen of panes, like Blender's editor areas: a
// binary tree whose leaves are panes and whose inner nodes split their
// space in two, side by side (`row`) or stacked (`column`), at a ratio a
// divider sets. Pure functions on immutable trees: an update returns a new
// tree, sharing every node it didn't change, and returns the same tree
// when nothing changed. What a pane shows (`P`) is opaque here.

export type SplitDirection = 'row' | 'column'

export type PaneLeaf<P> = { kind: 'pane'; id: string; pane: P }

export type PaneSplit<P> = {
  kind: 'split'
  id: string
  // `row`: `first` on the left, `second` on the right; `column`: `first`
  // on top
  direction: SplitDirection
  // The share of the space (without the divider) `first` asks for, from 0
  // to 1. The layout keeps both sides at least their minimum size, so the
  // share shown may differ while the screen is small (`layoutPanes`).
  ratio: number
  first: PaneNode<P>
  second: PaneNode<P>
}

export type PaneNode<P> = PaneLeaf<P> | PaneSplit<P>

// A screen with one pane
export function singlePane<P>(pane: P): PaneNode<P> {
  return { kind: 'pane', id: '1', pane }
}

// Every pane, in reading order (left to right, top to bottom)
export function paneLeaves<P>(tree: PaneNode<P>): PaneLeaf<P>[] {
  return tree.kind === 'pane'
    ? [tree]
    : [...paneLeaves(tree.first), ...paneLeaves(tree.second)]
}

// Ids are numbers, as strings, unique among the tree's panes and splits:
// a new one is one more than the largest in use
function nextIds(tree: PaneNode<unknown>, count: number): string[] {
  let largest = 0
  const visit = (node: PaneNode<unknown>) => {
    largest = Math.max(largest, Number(node.id) || 0)
    if (node.kind === 'split') {
      visit(node.first)
      visit(node.second)
    }
  }
  visit(tree)
  return Array.from({ length: count }, (_, index) =>
    String(largest + index + 1)
  )
}

// Replaces the node `id` with what `change` makes of it (the same tree if
// there's no such node, or `change` returns it unchanged)
function replaceNode<P>(
  tree: PaneNode<P>,
  id: string,
  change: (node: PaneNode<P>) => PaneNode<P>
): PaneNode<P> {
  if (tree.id === id) return change(tree)
  if (tree.kind === 'pane') return tree
  const first = replaceNode(tree.first, id, change)
  const second = replaceNode(tree.second, id, change)
  return first === tree.first && second === tree.second
    ? tree
    : { ...tree, first, second }
}

// Splits the pane `paneId` in two halves, side by side (`row`) or stacked
// (`column`). The new pane, on the right or below, starts as a copy of the
// split one (Blender's way); it's returned as `newPaneId`. The split pane
// keeps its id.
export function splitPane<P>(
  tree: PaneNode<P>,
  paneId: string,
  direction: SplitDirection
): { tree: PaneNode<P>; newPaneId: string | undefined } {
  if (!paneLeaves(tree).some((leaf) => leaf.id === paneId)) {
    return { tree, newPaneId: undefined }
  }
  const [splitId = '', newPaneId = ''] = nextIds(tree, 2)
  const next = replaceNode(tree, paneId, (node) => {
    if (node.kind !== 'pane') return node
    return {
      kind: 'split',
      id: splitId,
      direction,
      ratio: 0.5,
      first: node,
      second: { kind: 'pane', id: newPaneId, pane: node.pane },
    }
  })
  return { tree: next, newPaneId }
}

// Closes the pane `paneId`: the node next to it (its sibling, a pane or a
// whole split) takes the space of their split. The last pane can't be
// closed (the same tree comes back). `heir` is the pane, of those that took
// the space, nearest to the closed one: where the focus can go.
export function closePane<P>(
  tree: PaneNode<P>,
  paneId: string
): { tree: PaneNode<P>; heir: string | undefined } {
  let heir: string | undefined
  const close = (node: PaneNode<P>): PaneNode<P> => {
    if (node.kind === 'pane') return node
    if (node.first.kind === 'pane' && node.first.id === paneId) {
      heir = paneLeaves(node.second)[0]?.id
      return node.second
    }
    if (node.second.kind === 'pane' && node.second.id === paneId) {
      heir = paneLeaves(node.first).at(-1)?.id
      return node.first
    }
    const first = close(node.first)
    const second = close(node.second)
    return first === node.first && second === node.second
      ? node
      : { ...node, first, second }
  }
  const next = close(tree)
  return { tree: next, heir }
}

// Sets a split's ratio (kept between 0 and 1; the layout applies the
// minimum sizes)
export function resizeSplit<P>(
  tree: PaneNode<P>,
  splitId: string,
  ratio: number
): PaneNode<P> {
  const clamped = clamp(ratio, 0, 1)
  return replaceNode(tree, splitId, (node) =>
    node.kind === 'split' && node.ratio !== clamped
      ? { ...node, ratio: clamped }
      : node
  )
}

// Changes what the pane `paneId` shows
export function updatePane<P>(
  tree: PaneNode<P>,
  paneId: string,
  change: (pane: P) => P
): PaneNode<P> {
  return replaceNode(tree, paneId, (node) => {
    if (node.kind !== 'pane') return node
    const pane = change(node.pane)
    return pane === node.pane ? node : { ...node, pane }
  })
}

// Sizes, in pixels
export type PaneSizes = {
  // The smallest a pane gets while the screen has room for it
  minWidth: number
  minHeight: number
  // The gap between two panes, which is the divider
  divider: number
}

export type Rect = { x: number; y: number; width: number; height: number }

export type PaneLayout = { id: string; rect: Rect }

export type DividerLayout = {
  splitId: string
  direction: SplitDirection
  rect: Rect
  // The ids of the panes on its first side (left, or above)
  firstPanes: string[]
  // Along the split's axis: where the split starts and the space its two
  // sides share (without the divider)
  start: number
  available: number
  // The share of `available` the first side has as shown, and the least
  // and most it can have with both sides at their minimum size (all three
  // equal when there isn't room for both minimums)
  ratio: number
  minRatio: number
  maxRatio: number
}

export type ScreenLayout = { panes: PaneLayout[]; dividers: DividerLayout[] }

type Axis = 'x' | 'y'

const axisOf = (direction: SplitDirection): Axis =>
  direction === 'row' ? 'x' : 'y'

// The smallest a node can be along an axis with every pane at its minimum
export function minSize(
  node: PaneNode<unknown>,
  axis: Axis,
  sizes: PaneSizes
): number {
  if (node.kind === 'pane') {
    return axis === 'x' ? sizes.minWidth : sizes.minHeight
  }
  const first = minSize(node.first, axis, sizes)
  const second = minSize(node.second, axis, sizes)
  return axisOf(node.direction) === axis
    ? first + sizes.divider + second
    : Math.max(first, second)
}

// The least and most share of `available` the first side of a split can
// have with both sides at their minimum size. When the two minimums don't
// fit, both sides shrink in proportion to them: one share, no room to move.
function ratioBounds(
  split: PaneSplit<unknown>,
  available: number,
  sizes: PaneSizes
): { min: number; max: number } {
  const axis = axisOf(split.direction)
  const firstMin = minSize(split.first, axis, sizes)
  const secondMin = minSize(split.second, axis, sizes)
  if (available <= 0) return { min: 0.5, max: 0.5 }
  if (firstMin + secondMin > available) {
    const ratio = firstMin / (firstMin + secondMin)
    return { min: ratio, max: ratio }
  }
  return { min: firstMin / available, max: 1 - secondMin / available }
}

// Where every pane and divider goes in `rect`. Each split gives its sides
// their ratio of the space, but never less than their minimum size; when
// the screen is too small for the minimums (a narrow window), the panes
// shrink in proportion instead, so the screen never needs scrolling (each
// pane scrolls its own content). Whole pixels, so edges stay sharp.
export function layoutPanes(
  tree: PaneNode<unknown>,
  rect: Rect,
  sizes: PaneSizes
): ScreenLayout {
  const panes: PaneLayout[] = []
  const dividers: DividerLayout[] = []
  const place = (node: PaneNode<unknown>, area: Rect) => {
    if (node.kind === 'pane') {
      panes.push({ id: node.id, rect: area })
      return
    }
    const horizontal = node.direction === 'row'
    const start = horizontal ? area.x : area.y
    const total = horizontal ? area.width : area.height
    const available = Math.max(0, total - sizes.divider)
    const bounds = ratioBounds(node, available, sizes)
    const firstSize = Math.round(
      clamp(node.ratio, bounds.min, bounds.max) * available
    )
    const secondStart = start + firstSize + sizes.divider
    const secondSize = Math.max(0, total - firstSize - sizes.divider)
    const along = (from: number, size: number): Rect =>
      horizontal
        ? { x: from, y: area.y, width: size, height: area.height }
        : { x: area.x, y: from, width: area.width, height: size }
    place(node.first, along(start, firstSize))
    dividers.push({
      splitId: node.id,
      direction: node.direction,
      rect: along(start + firstSize, Math.min(sizes.divider, total)),
      firstPanes: paneLeaves(node.first).map((leaf) => leaf.id),
      start,
      available,
      ratio: available === 0 ? bounds.min : firstSize / available,
      minRatio: bounds.min,
      maxRatio: bounds.max,
    })
    place(node.second, along(secondStart, secondSize))
  }
  place(tree, rect)
  return { panes, dividers }
}

// The ratio a divider gets when dragged to `position` (a pointer's
// coordinate along the split's axis, in the same space as the layout): the
// divider's middle follows the pointer, within the divider's bounds
export function ratioAt(
  divider: DividerLayout,
  position: number,
  sizes: PaneSizes
): number {
  if (divider.available === 0) return divider.ratio
  const firstSize = position - divider.start - sizes.divider / 2
  return clamp(
    firstSize / divider.available,
    divider.minRatio,
    divider.maxRatio
  )
}

// The ratio a divider gets when moved by `pixels` (from the keyboard),
// within its bounds
export function nudgeRatio(divider: DividerLayout, pixels: number): number {
  if (divider.available === 0) return divider.ratio
  return clamp(
    divider.ratio + pixels / divider.available,
    divider.minRatio,
    divider.maxRatio
  )
}

// Whether a pane this size has room to be split in `direction`, with both
// halves at their minimum size
export function canSplit(
  rect: Rect,
  direction: SplitDirection,
  sizes: PaneSizes
): boolean {
  return direction === 'row'
    ? rect.width >= 2 * sizes.minWidth + sizes.divider
    : rect.height >= 2 * sizes.minHeight + sizes.divider
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
