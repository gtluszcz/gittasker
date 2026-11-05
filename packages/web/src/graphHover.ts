import type { GraphEdge } from '@monorepo/web/src/taskGraph'

// Hovering over an edge or a card in the Graph lights what it's about and
// dims everything else, so it's clear which tasks are connected: an edge
// lights itself and the two cards at its ends; a card lights itself,
// every edge to or from it and the cards at their other ends. Pure, for
// the tests; the canvas (`components/GraphCanvas.tsx`) draws it.

// How wide an edge reacts to the pointer, in screen pixels at any zoom:
// a few pixels either side of its thin line, so it's easy to hit
export const EDGE_HIT_WIDTH = 8

// An edge's hit area's width in the graph's units (the drawing is laid out
// at 100% and scaled by `zoom`), so it's `EDGE_HIT_WIDTH` on screen
export function edgeHitWidth(zoom: number): number {
  return EDGE_HIT_WIDTH / zoom
}

// An edge's key: a graph has one edge per pair of nodes and direction
// (`TaskGraph`), so it names the edge across the graph's live updates
export function edgeKey(edge: GraphEdge): string {
  return `${edge.from}>${edge.to}`
}

// What the pointer is over: an edge (its key) or a node (its id). A card
// is drawn over the edges, so when the pointer is on both, it's the card.
export type HoverTarget =
  | { kind: 'edge'; key: string }
  | { kind: 'node'; id: string }

// What stays lit while something is hovered: nodes by id, edges by key
export type GraphHighlight = {
  nodes: ReadonlySet<string>
  edges: ReadonlySet<string>
}

// The graph as far as hovering needs it
type HoverGraph = {
  nodes: readonly { id: string }[]
  edges: readonly GraphEdge[]
}

// The highlight for what's hovered, or `undefined` with nothing hovered,
// or when the graph no longer has it:
// - an edge: itself and the nodes at its two ends (one, for a task
//   listing itself);
// - a node: itself, every edge to or from it (either kind, either
//   direction) and the nodes at their other ends; just itself with none.
export function graphHighlight(
  graph: HoverGraph,
  target: HoverTarget | undefined
): GraphHighlight | undefined {
  if (target === undefined) return undefined
  if (target.kind === 'edge') {
    const edge = graph.edges.find(
      (candidate) => edgeKey(candidate) === target.key
    )
    if (edge === undefined) return undefined
    return {
      nodes: new Set([edge.from, edge.to]),
      edges: new Set([target.key]),
    }
  }
  if (!graph.nodes.some((node) => node.id === target.id)) return undefined
  const nodes = new Set([target.id])
  const edges = new Set<string>()
  for (const edge of graph.edges) {
    if (edge.from !== target.id && edge.to !== target.id) continue
    edges.add(edgeKey(edge))
    nodes.add(edge.from)
    nodes.add(edge.to)
  }
  return { nodes, edges }
}

// Which of the nodes (their ids, in the canvas's order) are dimmed: every
// one the highlight doesn't light; none without a highlight
export function dimmedNodes(
  ids: readonly string[],
  highlight: GraphHighlight | undefined
): boolean[] {
  return ids.map((id) => highlight !== undefined && !highlight.nodes.has(id))
}
