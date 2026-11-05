import { LINK_KINDS, LINK_STRENGTH } from '@monorepo/web/src/taskGraph'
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

// Each kind of link as the panel and the graph show it: its name, and its
// edges' colour (the user's decision: red for `blockedBy`, gray for
// `related`) as a stroke and a fill (the canvas's edges) and a background
// (the panel's legend)
export const LINK_KIND_STYLES: Readonly<
  Record<
    LinkKind,
    { name: string; stroke: string; fill: string; background: string }
  >
> = {
  blockedBy: {
    name: 'Blocked by',
    stroke: 'stroke-system-red',
    fill: 'fill-system-red',
    background: 'bg-system-red',
  },
  related: {
    name: 'Related',
    stroke: 'stroke-system-gray',
    fill: 'fill-system-gray',
    background: 'bg-system-gray',
  },
}

// What a Graph pane's Links control is set to. Each pane has its own
// (`GraphPaneState`); a split copies it.
export type GraphLinkSettings = {
  direction: GraphDirection
  depth: Readonly<Record<LinkKind, DepthChoice>>
  // Only equal or stronger links along a path (`noWeakerAfterStronger`)
  noWeakerAfterStronger: boolean
}

// The start (`DEFAULT_GRAPH_RULES`, the user's decisions): what each task
// lists, Blocked by all the way, Related one step, no weaker link after a
// stronger one
export const DEFAULT_LINK_SETTINGS: GraphLinkSettings = {
  direction: 'listed',
  depth: { blockedBy: 'all', related: '1' },
  noWeakerAfterStronger: true,
}

// The rule's checkbox in the Links panel, and its hint: the kinds'
// strength order (`LINK_STRENGTH`) in words
export const STRENGTH_RULE_LABEL = 'Only equal or stronger links along a path'
export function strengthHint(): string {
  const names = LINK_STRENGTH.map((kind) => LINK_KIND_STYLES[kind].name)
  return `${names.join(' is stronger than ')}: after a ${names[0] ?? ''} link, a path doesn’t go on through weaker ones.`
}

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
    noWeakerAfterStronger: settings.noWeakerAfterStronger,
  }
}

// How many of the settings (the direction, each kind's depth and the
// strength rule) differ from the start: what the Links button shows ("Links · 2"), so a
// narrowed graph isn't mistaken for the whole picture
export function changedLinkSettings(settings: GraphLinkSettings): number {
  return (
    (settings.direction === DEFAULT_LINK_SETTINGS.direction ? 0 : 1) +
    (settings.noWeakerAfterStronger ===
    DEFAULT_LINK_SETTINGS.noWeakerAfterStronger
      ? 0
      : 1) +
    LINK_KINDS.filter(
      (kind) => settings.depth[kind] !== DEFAULT_LINK_SETTINGS.depth[kind]
    ).length
  )
}

// The settings in words, for the Links button's tooltip, e.g. "Tasks that
// list it; Blocked by: All; Related: Off; Any links along a path"
export function describeLinkSettings(settings: GraphLinkSettings): string {
  const direction =
    DIRECTIONS.find((option) => option.value === settings.direction)?.label ??
    settings.direction
  const depths = LINK_STRENGTH.map((kind) => {
    const depth =
      DEPTHS.find((option) => option.value === settings.depth[kind])?.label ??
      settings.depth[kind]
    return `${LINK_KIND_STYLES[kind].name}: ${depth}`
  })
  const rule = settings.noWeakerAfterStronger
    ? STRENGTH_RULE_LABEL
    : 'Any links along a path'
  return [direction, ...depths, rule].join('; ')
}
