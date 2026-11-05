import { layoutGraph } from '@monorepo/web/src/graphLayout'
import type {
  GraphLayout,
  LayoutNode,
  LayoutSpacing,
  Point,
} from '@monorepo/web/src/graphLayout'
import type { GraphEdge } from '@monorepo/web/src/taskGraph'

// What the Graph view draws of a traversal's graph (`taskGraph.ts`): its
// edges, laid out (`graphLayout.ts`), with each link drawn once. Two tasks
// that list each other in `related` are two edges of the graph but one
// link, since a related link has no direction (the user's words: "related
// is bidirectional so this should be just one connection, ideally the
// shorter one"), so only the one with the shorter route is drawn. Every
// other edge is drawn as it is: `blockedBy` edges have a direction, so two
// tasks blocking each other keep two arrows, and two tasks joined by a
// `related` edge one way and a `blockedBy` edge the other keep both. Pure,
// for the tests; the canvas (`components/GraphCanvas.tsx`) draws it.

export type GraphDrawing = {
  layout: GraphLayout
  // The edges drawn, in the graph's order, each `layout.edges` route at
  // the same index: the graph's edges without the longer of each two-way
  // related pair
  edges: readonly GraphEdge[]
}

// The edges that are one link listed both ways: each pair of `related`
// edges between two tasks (not a task and itself), one either way, as the
// indexes of the two in `edges`, the earlier first, in the order of the
// later. A graph has one edge per pair of nodes and direction, so each
// pair once.
export function twoWayRelatedPairs(
  edges: readonly GraphEdge[]
): [number, number][] {
  const related = new Map<string, number>()
  const pairs: [number, number][] = []
  edges.forEach((edge, index) => {
    if (edge.kind !== 'related' || edge.from === edge.to) return
    const reverse = related.get(`${edge.to}>${edge.from}`)
    if (reverse !== undefined) pairs.push([reverse, index])
    related.set(`${edge.from}>${edge.to}`, index)
  })
  return pairs
}

// How long a route is on the canvas: its segments' lengths added up (each
// is horizontal or vertical; the rounded corners are left out, the same
// for every route)
export function routeLength(points: readonly Point[]): number {
  let length = 0
  for (let index = 1; index < points.length; index++) {
    const from = points[index - 1]
    const to = points[index]
    if (from === undefined || to === undefined) continue
    length += Math.abs(to.x - from.x) + Math.abs(to.y - from.y)
  }
  return length
}

// The nodes and edges laid out, each link once: the graph is laid out
// with every edge, and of each two-way related pair the edge whose route
// is shorter there is kept (the earlier in the graph's order when they're
// as long); then, if any edge was left out, laid out again with the edges
// kept, so the routes make room only for what's drawn. With the lister
// above the listed task (`traverseGraph`'s placement), the kept edge is
// the one running down between the two cards, not the one looping back up
// around the rows.
export function layoutTaskGraph(
  nodes: readonly LayoutNode[],
  edges: readonly GraphEdge[],
  spacing?: LayoutSpacing
): GraphDrawing {
  const all = layoutGraph(nodes, edges, spacing)
  const pairs = twoWayRelatedPairs(edges)
  if (pairs.length === 0) return { layout: all, edges }
  const left = new Set<number>()
  for (const [first, second] of pairs) {
    const firstLength = routeLength(all.edges[first] ?? [])
    const secondLength = routeLength(all.edges[second] ?? [])
    left.add(secondLength < firstLength ? first : second)
  }
  const kept = edges.filter((_, index) => !left.has(index))
  return { layout: layoutGraph(nodes, kept, spacing), edges: kept }
}
