import type { GraphRules, GraphStep } from '@monorepo/web/src/taskGraph'

// How far a Graph pane follows blockers from its root, chosen in its
// controls row with the Blockers control
// (`components/BlockersControl.tsx`). Pure: the panel shows these choices,
// and `graphRules` turns them into the traversal's rules (`traverseGraph`).

// How far a way can be followed, in the panel's order: off, a number of
// steps from the root, or all the way
export const DEPTHS = [
  { value: 'off', label: 'Off', depth: 0 },
  { value: '1', label: '1', depth: 1 },
  { value: '2', label: '2', depth: 2 },
  { value: '3', label: '3', depth: 3 },
  { value: 'all', label: 'All', depth: Infinity },
] as const
export type DepthChoice = (typeof DEPTHS)[number]['value']

// The two ways from the root, in the panel's order, named so that they're
// plain without knowing the graph: `down`, the root's blockers, their
// blockers and so on; `up`, the tasks it blocks, the tasks they block and
// so on
export const BLOCKER_WAYS: readonly { way: GraphStep; label: string }[] = [
  { way: 'down', label: 'What it waits for' },
  { way: 'up', label: 'What waits for it' },
]

// What a Graph pane's Blockers control is set to. Each pane has its own
// (`GraphPaneState`); a split copies it.
export type BlockerDepths = Readonly<Record<GraphStep, DepthChoice>>

// The start (`DEFAULT_GRAPH_RULES`): every blocker of the root, however
// far down, and nothing above it
export const DEFAULT_BLOCKER_DEPTHS: BlockerDepths = { down: 'all', up: 'off' }

// A depth choice's number of steps (every choice is in `DEPTHS`)
const depthOf = (choice: DepthChoice): number =>
  DEPTHS.find((option) => option.value === choice)?.depth ?? Infinity

// The traversal's rules for the depths
export function graphRules(depths: BlockerDepths): GraphRules {
  return { down: depthOf(depths.down), up: depthOf(depths.up) }
}

// How many of the depths differ from the start: what the Blockers button
// shows ("Blockers · 2"), so a narrowed graph isn't mistaken for the whole
// picture
export function changedBlockerDepths(depths: BlockerDepths): number {
  return BLOCKER_WAYS.filter(
    ({ way }) => depths[way] !== DEFAULT_BLOCKER_DEPTHS[way]
  ).length
}

// The depths in words, for the Blockers button's tooltip, e.g. "What it
// waits for: All; What waits for it: 2"
export function describeBlockerDepths(depths: BlockerDepths): string {
  return BLOCKER_WAYS.map(({ way, label }) => {
    const depth =
      DEPTHS.find((option) => option.value === depths[way])?.label ??
      depths[way]
    return `${label}: ${depth}`
  }).join('; ')
}
