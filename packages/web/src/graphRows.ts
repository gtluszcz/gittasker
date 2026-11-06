import type { GraphEdge } from '@monorepo/web/src/taskGraph'

// The rows of the Graph view's tasks once blockers are placed: a blocker
// is always in a row below every shown task it blocks (the user's words:
// "block arrows always go upwards"). The traversal (`taskGraph.ts`) places
// each task by its shortest path from the root, so a blocker it reaches by
// a short path can be level with, or above, a task it blocks that's
// reached by a longer one. This moves such tasks and nothing else: rows
// that already keep the rule stay as they are. Pure.
//
// Only `blockedBy` edges count: `related` links have no direction, so they
// never force a row, and where they disagree `blockedBy` wins. Tasks that
// block each other in a cycle can't all keep the rule: only as many of
// their links as the cycle needs are left out of it (`acyclicBlockers`),
// and every other link keeps it. A task listing itself is left as it is.

// Which rows the tasks go in, from `rows`, each task's row by its shortest
// path (`GraphNode.layer`), for the edges drawn. The root stays in row 0.
// Each task is on one side of the root, and moves away from it only as far
// as the rule needs: below the root further down, above it further up, so
// no task moves into the root's row. The sides:
// - Above: every task blocked, directly or not, by the root, and every
//   task in `onlyAbove` (reached only by paths going up, with Keep each
//   path's direction) unless the root is blocked by it, directly or not;
//   then every task those block, as a blocked task must be above them.
// - Below: the root's blockers, every other task in the root's row or
//   under it, and all their blockers, which may bring a task from above
//   the root below it.
// - Above again: the rest, the tasks above the root that nothing moved.
// Only `related` links can take a task off the side its paths reached it
// on, so blocking links never mix the two sides.
export function settleRows(
  rootId: string,
  rows: ReadonlyMap<string, number>,
  edges: readonly GraphEdge[],
  onlyAbove: ReadonlySet<string>
): ReadonlyMap<string, number> {
  const { blockersOf, blockedBy } = acyclicBlockers(rows, edges)
  const rootsBlockers = closure([rootId], blockersOf)
  const above = closure(
    [
      ...closure([rootId], blockedBy),
      ...[...onlyAbove].filter((id) => !rootsBlockers.has(id)),
    ],
    blockedBy
  )
  const below = closure(
    [
      ...listOf(blockersOf, rootId),
      ...[...rows.keys()].filter(
        (id) => (rows.get(id) ?? 0) >= 0 && !above.has(id)
      ),
    ],
    blockersOf
  )

  const settled = new Map([[rootId, 0]])
  // A task below the root goes by the tasks it blocks, one above it by its
  // blockers on that side. `acyclicBlockers` leaves no cycle, so this ends.
  const rowOf = (id: string): number => {
    const known = settled.get(id)
    if (known !== undefined) return known
    const row = rows.get(id) ?? 0
    const value = below.has(id)
      ? Math.max(row, ...listOf(blockedBy, id).map((by) => rowOf(by) + 1))
      : Math.min(
          row,
          -1,
          ...listOf(blockersOf, id)
            .filter((blocker) => !below.has(blocker))
            .map((blocker) => rowOf(blocker) - 1)
        )
    settled.set(id, value)
    return value
  }
  return new Map([...rows.keys()].map((id) => [id, rowOf(id)]))
}

type Links = ReadonlyMap<string, readonly string[]>

function listOf(links: Links, id: string): readonly string[] {
  return links.get(id) ?? []
}

// `seeds` and every id reached from them
function closure(seeds: Iterable<string>, links: Links): Set<string> {
  const reached = new Set(seeds)
  for (const id of reached) {
    for (const next of listOf(links, id)) reached.add(next)
  }
  return reached
}

// The `blockedBy` edges as links both ways, leaving out each one that
// would close a cycle, so every link on no cycle is there. Links already
// going down come first, so the ones left out are those going the wrong
// way, and a cycle stays in the rows it has.
function acyclicBlockers(
  rows: ReadonlyMap<string, number>,
  edges: readonly GraphEdge[]
): { blockersOf: Links; blockedBy: Links } {
  const blockersOf = new Map<string, string[]>()
  const blockedBy = new Map<string, string[]>()
  const add = (links: Map<string, string[]>, id: string, other: string) => {
    links.set(id, [...listOf(links, id), other])
  }
  const goesDown = ({ from, to }: GraphEdge) =>
    (rows.get(to) ?? 0) > (rows.get(from) ?? 0)
  const blocking = edges.filter(
    (edge) => edge.kind === 'blockedBy' && edge.from !== edge.to
  )
  for (const { from, to } of [
    ...blocking.filter(goesDown),
    ...blocking.filter((edge) => !goesDown(edge)),
  ]) {
    if (closure([to], blockersOf).has(from)) continue
    add(blockersOf, from, to)
    add(blockedBy, to, from)
  }
  return { blockersOf, blockedBy }
}
