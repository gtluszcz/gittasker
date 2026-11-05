import type { ArrowEnd } from '@monorepo/web/src/edgePath'
import { LINK_KINDS } from '@monorepo/web/src/taskGraph'
import type {
  GraphDirection,
  GraphRules,
  LinkKind,
} from '@monorepo/web/src/taskGraph'

// The Graph's link settings, chosen in its controls row with the Links
// control (`components/LinksControl.tsx`): which way links are followed
// and how deep each kind is. Pure: the panel shows these choices, and
// `graphRules` turns them into the traversal's rules (`traverseGraph`).

// The ways links can be followed, in the panel's order
export const DIRECTIONS: readonly { value: GraphDirection; label: string }[] = [
  { value: 'listed', label: 'What each task lists' },
  { value: 'listing', label: 'Tasks that list it' },
  { value: 'both', label: 'Both ways' },
]

// How deep a kind of link can be followed, in the panel's order: off, a
// number of steps from the root, or all the way
export const DEPTHS = [
  { value: 'off', label: 'Off', depth: 0 },
  { value: '1', label: '1', depth: 1 },
  { value: '2', label: '2', depth: 2 },
  { value: '3', label: '3', depth: 3 },
  { value: 'all', label: 'All', depth: Infinity },
] as const
export type DepthChoice = (typeof DEPTHS)[number]['value']

// Each kind of link as the panel's legend and the graph's edges show it:
// its name, its edges' colour (the user's decision: red for `blockedBy`,
// gray for `related`) as a stroke (the line) and a fill (the arrowhead),
// and where its arrowhead is (`arrow`, the user's decision: "the related
// links should have no arrow; the blocked links should have an arrow that
// points from the blocking node to the blocked"). An edge's route runs
// from the task that lists the link to the listed one (`GraphEdge`,
// whichever way the link was followed), so `start` is the listing task's
// end: for `blockedBy`, the blocked task's.
export const LINK_KIND_STYLES: Readonly<
  Record<
    LinkKind,
    { name: string; stroke: string; fill: string; arrow: ArrowEnd }
  >
> = {
  blockedBy: {
    name: 'Blocked by',
    stroke: 'stroke-system-red',
    fill: 'fill-system-red',
    arrow: 'start',
  },
  related: {
    name: 'Related',
    stroke: 'stroke-system-gray',
    fill: 'fill-system-gray',
    arrow: 'none',
  },
}

// What a Graph pane's Links control is set to. Each pane has its own
// (`GraphPaneState`); a split copies it.
export type GraphLinkSettings = {
  direction: GraphDirection
  depth: Readonly<Record<LinkKind, DepthChoice>>
  // Consecutive links of one kind (`GraphRules.consecutive`)
  consecutive: boolean
  // Each path keeping its direction (`GraphRules.keepDirection`; only
  // matters with `both`, but kept, and counted, with every direction)
  keepDirection: boolean
}

// The start (`DEFAULT_GRAPH_RULES`, the user's decisions): what each task
// lists, Blocked by all the way, Related one step, consecutive links of
// one kind, each path keeping its direction
export const DEFAULT_LINK_SETTINGS: GraphLinkSettings = {
  direction: 'listed',
  depth: { blockedBy: 'all', related: '1' },
  consecutive: true,
  keepDirection: true,
}

// The rules' checkboxes in the Links panel, and their hints
export const CONSECUTIVE_LABEL = 'Consecutive links of one kind'
export const CONSECUTIVE_HINT =
  'A path from the root follows only the kind of its first link.'
export const KEEP_DIRECTION_LABEL = 'Keep each path’s direction'
export const KEEP_DIRECTION_HINT =
  'A path from the root goes only down, to what tasks list, or only up, to the tasks that list them.'
// The checkbox's tooltip while it doesn't apply (any direction but Both
// ways), where it's shown disabled
export const KEEP_DIRECTION_DISABLED = 'Only matters with Both ways'

// Whether each path's direction matters for `direction`: only when links
// are followed both ways
export const keepsDirection = (direction: GraphDirection): boolean =>
  direction === 'both'

// A depth choice's number of steps (every choice is in `DEPTHS`)
const depthOf = (choice: DepthChoice): number =>
  DEPTHS.find((option) => option.value === choice)?.depth ?? Infinity

// The traversal's rules for the settings
export function graphRules(settings: GraphLinkSettings): GraphRules {
  return {
    direction: settings.direction,
    depth: {
      blockedBy: depthOf(settings.depth.blockedBy),
      related: depthOf(settings.depth.related),
    },
    consecutive: settings.consecutive,
    keepDirection: settings.keepDirection,
  }
}

// How many of the settings (the direction, each kind's depth, consecutive
// links and keeping each path's direction) differ from the start: what
// the Links button shows ("Links · 2"), so a narrowed graph isn't
// mistaken for the whole picture
export function changedLinkSettings(settings: GraphLinkSettings): number {
  return (
    (settings.direction === DEFAULT_LINK_SETTINGS.direction ? 0 : 1) +
    (settings.consecutive === DEFAULT_LINK_SETTINGS.consecutive ? 0 : 1) +
    (settings.keepDirection === DEFAULT_LINK_SETTINGS.keepDirection ? 0 : 1) +
    LINK_KINDS.filter(
      (kind) => settings.depth[kind] !== DEFAULT_LINK_SETTINGS.depth[kind]
    ).length
  )
}

// The settings in words, for the Links button's tooltip, e.g. "Tasks that
// list it; Blocked by: All; Related: Off; Links of any kind along a path;
// Keep each path’s direction"
export function describeLinkSettings(settings: GraphLinkSettings): string {
  const direction =
    DIRECTIONS.find((option) => option.value === settings.direction)?.label ??
    settings.direction
  const depths = LINK_KINDS.map((kind) => {
    const depth =
      DEPTHS.find((option) => option.value === settings.depth[kind])?.label ??
      settings.depth[kind]
    return `${LINK_KIND_STYLES[kind].name}: ${depth}`
  })
  const rule = settings.consecutive
    ? CONSECUTIVE_LABEL
    : 'Links of any kind along a path'
  const way = settings.keepDirection
    ? KEEP_DIRECTION_LABEL
    : 'Paths may change direction'
  return [direction, ...depths, rule, way].join('; ')
}
