import { describe, expect, it } from 'vitest'
import { EDGE_WIDTH } from '@monorepo/web/src/edgePath'
import {
  dimmedNodes,
  EDGE_HIT_WIDTH,
  edgeHitWidth,
  edgeKey,
  graphHighlight,
} from '@monorepo/web/src/graphHover'
import type { GraphHighlight } from '@monorepo/web/src/graphHover'
import type { GraphEdge } from '@monorepo/web/src/taskGraph'

// Which cards and lines stay lit while an edge or a card of the Graph is
// hovered

// c blocked by b, b by a; c and d related both ways; e on its own
const graph = {
  nodes: ['c', 'b', 'd', 'a', 'e'].map((id) => ({ id })),
  edges: [
    { from: 'c', to: 'b', kind: 'blockedBy' },
    { from: 'b', to: 'a', kind: 'blockedBy' },
    { from: 'c', to: 'd', kind: 'related' },
    { from: 'd', to: 'c', kind: 'related' },
  ] satisfies GraphEdge[],
}

// A highlight's nodes and edges, sorted, to compare
function lit(highlight: GraphHighlight | undefined) {
  if (highlight === undefined) return undefined
  return {
    nodes: [...highlight.nodes].sort(),
    edges: [...highlight.edges].sort(),
  }
}

describe('edgeKey', () => {
  it('names an edge by its pair and direction', () => {
    expect(edgeKey({ from: 'c', to: 'd', kind: 'related' })).toBe('c>d')
    expect(edgeKey({ from: 'd', to: 'c', kind: 'related' })).toBe('d>c')
  })

  it('gives every edge of a graph its own key', () => {
    expect(new Set(graph.edges.map(edgeKey)).size).toBe(graph.edges.length)
  })
})

describe('graphHighlight', () => {
  it('lights nothing with nothing hovered', () => {
    expect(graphHighlight(graph, undefined)).toBeUndefined()
  })

  describe('an edge', () => {
    it('lights itself and the nodes at its two ends', () => {
      expect(lit(graphHighlight(graph, { kind: 'edge', key: 'b>a' }))).toEqual({
        nodes: ['a', 'b'],
        edges: ['b>a'],
      })
    })

    it('tells the two directions between a pair apart', () => {
      expect(lit(graphHighlight(graph, { kind: 'edge', key: 'd>c' }))).toEqual({
        nodes: ['c', 'd'],
        edges: ['d>c'],
      })
    })

    it('lights one node for a task listing itself', () => {
      const loop = {
        nodes: [{ id: 'a' }],
        edges: [{ from: 'a', to: 'a', kind: 'related' }] satisfies GraphEdge[],
      }
      expect(lit(graphHighlight(loop, { kind: 'edge', key: 'a>a' }))).toEqual({
        nodes: ['a'],
        edges: ['a>a'],
      })
    })

    it('lights nothing once the graph no longer has it', () => {
      expect(
        graphHighlight(graph, { kind: 'edge', key: 'a>b' })
      ).toBeUndefined()
      expect(
        graphHighlight({ nodes: [], edges: [] }, { kind: 'edge', key: 'c>b' })
      ).toBeUndefined()
    })
  })

  describe('a node', () => {
    it('lights itself, its edges both ways and the nodes at their other ends', () => {
      expect(lit(graphHighlight(graph, { kind: 'node', id: 'b' }))).toEqual({
        nodes: ['a', 'b', 'c'],
        edges: ['b>a', 'c>b'],
      })
    })

    it('lights a pair linked both ways once, with both edges', () => {
      expect(lit(graphHighlight(graph, { kind: 'node', id: 'd' }))).toEqual({
        nodes: ['c', 'd'],
        edges: ['c>d', 'd>c'],
      })
    })

    it('lights both edges of a pair with a blockedBy and a related link', () => {
      const pair = {
        nodes: [{ id: 'x' }, { id: 'y' }, { id: 'z' }],
        edges: [
          { from: 'x', to: 'y', kind: 'blockedBy' },
          { from: 'y', to: 'x', kind: 'related' },
          { from: 'y', to: 'z', kind: 'related' },
        ] satisfies GraphEdge[],
      }
      expect(lit(graphHighlight(pair, { kind: 'node', id: 'x' }))).toEqual({
        nodes: ['x', 'y'],
        edges: ['x>y', 'y>x'],
      })
    })

    it('follows only its own edges in a cycle', () => {
      const cycle = {
        nodes: [{ id: 'p' }, { id: 'q' }, { id: 'r' }, { id: 's' }],
        edges: [
          { from: 'p', to: 'q', kind: 'blockedBy' },
          { from: 'q', to: 'r', kind: 'blockedBy' },
          { from: 'r', to: 's', kind: 'blockedBy' },
          { from: 's', to: 'p', kind: 'blockedBy' },
        ] satisfies GraphEdge[],
      }
      expect(lit(graphHighlight(cycle, { kind: 'node', id: 'q' }))).toEqual({
        nodes: ['p', 'q', 'r'],
        edges: ['p>q', 'q>r'],
      })
    })

    it('lights a link to itself, with its other edges', () => {
      const loop = {
        nodes: [{ id: 'a' }, { id: 'b' }],
        edges: [
          { from: 'a', to: 'a', kind: 'related' },
          { from: 'a', to: 'b', kind: 'blockedBy' },
        ] satisfies GraphEdge[],
      }
      expect(lit(graphHighlight(loop, { kind: 'node', id: 'a' }))).toEqual({
        nodes: ['a', 'b'],
        edges: ['a>a', 'a>b'],
      })
    })

    it('lights only itself with no edges', () => {
      expect(lit(graphHighlight(graph, { kind: 'node', id: 'e' }))).toEqual({
        nodes: ['e'],
        edges: [],
      })
    })

    it('lights nothing once the graph no longer has it', () => {
      expect(
        graphHighlight(graph, { kind: 'node', id: 'gone' })
      ).toBeUndefined()
    })
  })
})

describe('dimmedNodes', () => {
  const ids = graph.nodes.map((node) => node.id)

  it('dims nothing without a highlight', () => {
    expect(dimmedNodes(ids, undefined)).toEqual([
      false,
      false,
      false,
      false,
      false,
    ])
  })

  it('dims every node not at an end of the hovered edge, in order', () => {
    expect(
      dimmedNodes(ids, graphHighlight(graph, { kind: 'edge', key: 'c>b' }))
    ).toEqual([false, false, true, true, true])
  })

  it('dims every node not linked to the hovered node', () => {
    expect(
      dimmedNodes(ids, graphHighlight(graph, { kind: 'node', id: 'c' }))
    ).toEqual([false, false, false, true, true])
  })

  it('keeps a placeholder at an end of the edge lit, like a card', () => {
    const toMissing = {
      nodes: [{ id: 'a' }, { id: 'missing' }, { id: 'b' }],
      edges: [
        { from: 'a', to: 'missing', kind: 'blockedBy' },
      ] satisfies GraphEdge[],
    }
    expect(
      dimmedNodes(
        ['a', 'missing', 'b'],
        graphHighlight(toMissing, { kind: 'edge', key: 'a>missing' })
      )
    ).toEqual([false, false, true])
  })
})

describe('edgeHitWidth', () => {
  it('is the same width on screen at every zoom', () => {
    for (const zoom of [0.1, 0.5, 1, 2]) {
      expect(edgeHitWidth(zoom) * zoom).toBeCloseTo(EDGE_HIT_WIDTH)
    }
  })

  it('is wider than the line itself at 100%', () => {
    expect(edgeHitWidth(1)).toBe(EDGE_HIT_WIDTH)
    expect(EDGE_HIT_WIDTH).toBeGreaterThan(EDGE_WIDTH)
  })
})
