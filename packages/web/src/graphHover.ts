import type { GraphEdge } from '@monorepo/web/src/taskGraph'

// Hovering over an edge in the Graph: the line and the two cards at its
// ends stay as they are, and every other card and line is dimmed, so it's
// clear which two tasks the line joins. Pure, for the tests; the canvas
// (`components/GraphCanvas.tsx`) draws it.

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

// What stays lit while an edge is hovered: the edge (its key) and the
// nodes at its two ends (one, for a task listing itself)
export type EdgeHighlight = {
  key: string
  nodes: ReadonlySet<string>
}

// The highlight for the hovered edge (its key), or `undefined` with none
// hovered, or when the graph no longer has it
export function edgeHighlight(
  edges: readonly GraphEdge[],
  hovered: string | undefined
): EdgeHighlight | undefined {
  if (hovered === undefined) return undefined
  const edge = edges.find((candidate) => edgeKey(candidate) === hovered)
  if (edge === undefined) return undefined
  return { key: hovered, nodes: new Set([edge.from, edge.to]) }
}

// Which of the nodes (their ids, in the canvas's order) are dimmed: every
// one not at an end of the highlighted edge; none without a highlight
export function dimmedNodes(
  ids: readonly string[],
  highlight: EdgeHighlight | undefined
): boolean[] {
  return ids.map((id) => highlight !== undefined && !highlight.nodes.has(id))
}
