import { describe, expect, it } from 'vitest'
import { layoutGraph, orderRows } from '@monorepo/web/src/graphLayout'
import type {
  GraphLayout,
  LayoutEdge,
  LayoutNode,
  Point,
  Rect,
} from '@monorepo/web/src/graphLayout'

// The Graph view's layout: rows from the top, nodes that never overlap,
// orthogonal edges that never pass through a node

function node(id: string, layer: number, height = 60, width = 256): LayoutNode {
  return { id, layer, width, height }
}

function edge(from: string, to: string): LayoutEdge {
  return { from, to }
}

function box(layout: GraphLayout, id: string): Rect {
  const rect = layout.nodes.get(id)
  if (rect === undefined) throw new Error(`No box for ${id}`)
  return rect
}

// Whether a point is on a box's border
function onBorder(point: Point, rect: Rect): boolean {
  const close = (a: number, b: number) => Math.abs(a - b) < 0.01
  const withinX =
    point.x >= rect.x - 0.01 && point.x <= rect.x + rect.width + 0.01
  const withinY =
    point.y >= rect.y - 0.01 && point.y <= rect.y + rect.height + 0.01
  return (
    (withinX &&
      (close(point.y, rect.y) || close(point.y, rect.y + rect.height))) ||
    (withinY && (close(point.x, rect.x) || close(point.x, rect.x + rect.width)))
  )
}

// Whether the segment from `a` to `b` (horizontal or vertical) passes
// through the inside of a box
function crossesInside(a: Point, b: Point, rect: Rect): boolean {
  const left = Math.min(a.x, b.x)
  const right = Math.max(a.x, b.x)
  const top = Math.min(a.y, b.y)
  const bottom = Math.max(a.y, b.y)
  const e = 0.01
  return (
    left < rect.x + rect.width - e &&
    right > rect.x + e &&
    top < rect.y + rect.height - e &&
    bottom > rect.y + e
  )
}

// Every rule a layout keeps, whatever the graph
function expectValidLayout(
  layout: GraphLayout,
  nodes: readonly LayoutNode[],
  edges: readonly LayoutEdge[]
) {
  const boxes = nodes.map((n) => ({ node: n, rect: box(layout, n.id) }))

  for (const { node: n, rect } of boxes) {
    // The node's size, inside the drawing
    expect(rect.width).toBe(n.width)
    expect(rect.height).toBe(n.height)
    expect(rect.x).toBeGreaterThanOrEqual(-0.01)
    expect(rect.y).toBeGreaterThanOrEqual(-0.01)
    expect(rect.x + rect.width).toBeLessThanOrEqual(layout.width + 0.01)
    expect(rect.y + rect.height).toBeLessThanOrEqual(layout.height + 0.01)
  }

  // No two nodes overlap
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]?.rect
      const b = boxes[j]?.rect
      if (a === undefined || b === undefined) continue
      const apart =
        a.x + a.width <= b.x ||
        b.x + b.width <= a.x ||
        a.y + a.height <= b.y ||
        b.y + b.height <= a.y
      expect(
        apart,
        `${String(boxes[i]?.node.id)} and ${String(boxes[j]?.node.id)} overlap`
      ).toBe(true)
    }
  }

  // Rows from the top: a later layer is lower, a layer's nodes share a top
  for (const a of boxes) {
    for (const b of boxes) {
      if (a.node.layer < b.node.layer) {
        expect(a.rect.y + a.rect.height).toBeLessThan(b.rect.y)
      }
      if (a.node.layer === b.node.layer) expect(a.rect.y).toBe(b.rect.y)
    }
  }

  expect(layout.edges).toHaveLength(edges.length)
  const horizontal: { y: number; left: number; right: number; edge: number }[] =
    []
  layout.edges.forEach((points, index) => {
    const { from, to } = edges[index] ?? { from: '', to: '' }
    const first = points[0]
    const last = points.at(-1)
    expect(first).toBeDefined()
    expect(last).toBeDefined()
    if (first === undefined || last === undefined) return
    // From the source's border to the target's
    expect(onBorder(first, box(layout, from))).toBe(true)
    expect(onBorder(last, box(layout, to))).toBe(true)
    for (let p = 1; p < points.length; p++) {
      const a = points[p - 1]
      const b = points[p]
      if (a === undefined || b === undefined) continue
      // Every segment horizontal or vertical
      expect(a.x === b.x || a.y === b.y).toBe(true)
      // Inside the drawing
      for (const point of [a, b]) {
        expect(point.x).toBeGreaterThanOrEqual(-0.01)
        expect(point.x).toBeLessThanOrEqual(layout.width + 0.01)
        expect(point.y).toBeLessThanOrEqual(layout.height + 0.01)
      }
      // Never through a node, its own included
      for (const { node: n, rect } of boxes) {
        expect(
          crossesInside(a, b, rect),
          `edge ${from}>${to} passes through ${n.id}`
        ).toBe(false)
      }
      if (a.y === b.y && a.x !== b.x) {
        horizontal.push({
          y: a.y,
          left: Math.min(a.x, b.x),
          right: Math.max(a.x, b.x),
          edge: index,
        })
      }
    }
  })
  // No two edges run along each other sideways
  for (let i = 0; i < horizontal.length; i++) {
    for (let j = i + 1; j < horizontal.length; j++) {
      const a = horizontal[i]
      const b = horizontal[j]
      if (a === undefined || b === undefined || a.edge === b.edge) continue
      if (Math.abs(a.y - b.y) > 0.01) continue
      expect(a.right <= b.left || b.right <= a.left).toBe(true)
    }
  }
}

// The nodes of each row, left to right
function rowsOf(layout: GraphLayout, nodes: readonly LayoutNode[]): string[][] {
  const layers = [...new Set(nodes.map((n) => n.layer))].sort((a, b) => a - b)
  return layers.map((layer) =>
    nodes
      .filter((n) => n.layer === layer)
      .sort((a, b) => box(layout, a.id).x - box(layout, b.id).x)
      .map((n) => n.id)
  )
}

describe('layoutGraph', () => {
  it('lays out nothing as an empty drawing', () => {
    const layout = layoutGraph([], [])
    expect(layout.width).toBe(0)
    expect(layout.nodes.size).toBe(0)
  })

  it('puts a chain one node under another, the edges straight down', () => {
    const nodes = [node('c', 0), node('b', 1, 80), node('a', 2)]
    const edges = [edge('c', 'b'), edge('b', 'a')]
    const layout = layoutGraph(nodes, edges)
    expectValidLayout(layout, nodes, edges)
    expect(box(layout, 'c').x).toBe(box(layout, 'b').x)
    expect(box(layout, 'b').x).toBe(box(layout, 'a').x)
    for (const points of layout.edges) expect(points).toHaveLength(2)
  })

  it('spaces a row evenly, centred under the root', () => {
    const nodes = [node('root', 0), node('a', 1), node('b', 1), node('c', 1)]
    const edges = [edge('root', 'a'), edge('root', 'b'), edge('root', 'c')]
    const layout = layoutGraph(nodes, edges)
    expectValidLayout(layout, nodes, edges)
    const [a, b, c] = ['a', 'b', 'c'].map((id) => box(layout, id))
    if (a === undefined || b === undefined || c === undefined) return
    expect(b.x - (a.x + a.width)).toBe(c.x - (b.x + b.width))
    const root = box(layout, 'root')
    expect(root.x + root.width / 2).toBe(b.x + b.width / 2)
    // The root in the middle of the drawing
    expect(root.x + root.width / 2).toBe(layout.width / 2)
  })

  it('gives a row the height of its tallest node, the nodes at its top', () => {
    const nodes = [
      node('root', 0),
      node('a', 1, 40),
      node('b', 1, 120),
      node('c', 2),
    ]
    const edges = [edge('root', 'a'), edge('root', 'b'), edge('a', 'c')]
    const layout = layoutGraph(nodes, edges)
    expectValidLayout(layout, nodes, edges)
    expect(box(layout, 'c').y).toBeGreaterThan(box(layout, 'b').y + 120)
  })

  it('routes a shared dependency, a cycle, a self link and links within a row', () => {
    // root → a → shared, root → b → c → shared; c → root (a cycle); a → b
    // (within a row); b → b (itself)
    const nodes = [
      node('root', 0),
      node('a', 1),
      node('b', 1),
      node('shared', 2),
      node('c', 2),
      node('missing', 1, 32, 160),
    ]
    const edges = [
      edge('root', 'a'),
      edge('root', 'b'),
      edge('root', 'missing'),
      edge('a', 'shared'),
      edge('b', 'c'),
      edge('c', 'shared'),
      edge('c', 'root'),
      edge('a', 'b'),
      edge('b', 'b'),
    ]
    const layout = layoutGraph(nodes, edges)
    expectValidLayout(layout, nodes, edges)
    // The edge back up to the root goes round the side, into the root's
    // bottom
    const back = layout.edges[6] ?? []
    const root = box(layout, 'root')
    expect(back.at(-1)?.y).toBe(root.y + root.height)
    const rects = nodes.map((n) => box(layout, n.id))
    const nodesLeft = Math.min(...rects.map((rect) => rect.x))
    const nodesRight = Math.max(...rects.map((rect) => rect.x + rect.width))
    expect(
      back.some((point) => point.x < nodesLeft || point.x > nodesRight)
    ).toBe(true)
  })

  it('routes an edge down past a row through a lane, into the top', () => {
    const nodes = [node('a', 0), node('b', 1), node('c', 2)]
    const edges = [edge('a', 'b'), edge('b', 'c'), edge('a', 'c')]
    const layout = layoutGraph(nodes, edges)
    expectValidLayout(layout, nodes, edges)
    const long = layout.edges[2] ?? []
    expect(long.at(-1)?.y).toBe(box(layout, 'c').y)
  })

  it('orders rows to avoid crossings', () => {
    // Given in the crossing order: b's child first
    const nodes = [
      node('root', 0),
      node('a', 1),
      node('b', 1),
      node('b2', 2),
      node('a2', 2),
    ]
    const edges = [
      edge('root', 'a'),
      edge('root', 'b'),
      edge('a', 'a2'),
      edge('b', 'b2'),
    ]
    const layout = layoutGraph(nodes, edges)
    expectValidLayout(layout, nodes, edges)
    expect(rowsOf(layout, nodes)).toEqual([['root'], ['a', 'b'], ['a2', 'b2']])
  })

  it('keeps the given order when nothing crosses', () => {
    expect(
      orderRows(
        [['r'], ['x', 'y', 'z']],
        [edge('r', 'x'), edge('r', 'y'), edge('r', 'z')],
        (id) => (id === 'r' ? 0 : 1)
      )
    ).toEqual([['r'], ['x', 'y', 'z']])
  })

  it('gives the same layout for the same graph', () => {
    const nodes = [node('root', 0), node('a', 1), node('b', 1), node('c', 2)]
    const edges = [
      edge('root', 'a'),
      edge('root', 'b'),
      edge('b', 'c'),
      edge('c', 'a'),
    ]
    expect(layoutGraph(nodes, edges)).toEqual(layoutGraph(nodes, edges))
  })

  it('keeps every rule in bigger graphs', () => {
    // Pseudo-random graphs, the same every run: layers from a
    // breadth-first walk, links anywhere (up, down, within a row, to
    // itself), nodes of different heights
    let seed = 7
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed / 2147483648
    }
    for (let graph = 0; graph < 30; graph++) {
      const count = 2 + Math.floor(random() * 30)
      const nodes: LayoutNode[] = [node('n0', 0)]
      const edges: LayoutEdge[] = []
      for (let index = 1; index < count; index++) {
        const parent = nodes[Math.floor(random() * nodes.length)]
        if (parent === undefined) continue
        const id = `n${String(index)}`
        nodes.push(
          node(
            id,
            parent.layer + 1,
            40 + Math.floor(random() * 60),
            random() < 0.2 ? 160 : 256
          )
        )
        edges.push(edge(parent.id, id))
      }
      const extra = Math.floor(random() * count)
      for (let index = 0; index < extra; index++) {
        const from = nodes[Math.floor(random() * nodes.length)]
        const to = nodes[Math.floor(random() * nodes.length)]
        if (from === undefined || to === undefined) continue
        if (edges.some((e) => e.from === from.id && e.to === to.id)) continue
        edges.push(edge(from.id, to.id))
      }
      // In layer order, as the traversal gives them
      nodes.sort((a, b) => a.layer - b.layer)
      const layout = layoutGraph(nodes, edges)
      expectValidLayout(layout, nodes, edges)
    }
  })
})
