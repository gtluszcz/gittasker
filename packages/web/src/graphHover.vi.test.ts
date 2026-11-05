import { describe, expect, it } from 'vitest'
import { EDGE_WIDTH } from '@monorepo/web/src/edgePath'
import {
  dimmedNodes,
  EDGE_HIT_WIDTH,
  edgeHighlight,
  edgeHitWidth,
  edgeKey,
} from '@monorepo/web/src/graphHover'
import type { GraphEdge } from '@monorepo/web/src/taskGraph'

// Which cards and lines stay lit while an edge of the Graph is hovered

const edges: GraphEdge[] = [
  { from: 'c', to: 'b', kind: 'blockedBy' },
  { from: 'b', to: 'a', kind: 'blockedBy' },
  { from: 'c', to: 'd', kind: 'related' },
  { from: 'd', to: 'c', kind: 'related' },
]

describe('edgeKey', () => {
  it('names an edge by its pair and direction', () => {
    expect(edgeKey({ from: 'c', to: 'd', kind: 'related' })).toBe('c>d')
    expect(edgeKey({ from: 'd', to: 'c', kind: 'related' })).toBe('d>c')
  })

  it('gives every edge of a graph its own key', () => {
    expect(new Set(edges.map(edgeKey)).size).toBe(edges.length)
  })
})

describe('edgeHighlight', () => {
  it('lights nothing with no edge hovered', () => {
    expect(edgeHighlight(edges, undefined)).toBeUndefined()
  })

  it('lights the hovered edge and the nodes at its two ends', () => {
    const highlight = edgeHighlight(edges, 'b>a')
    expect(highlight?.key).toBe('b>a')
    expect([...(highlight?.nodes ?? [])]).toEqual(['b', 'a'])
  })

  it('tells the two directions between a pair apart', () => {
    expect(edgeHighlight(edges, 'd>c')?.key).toBe('d>c')
    expect([...(edgeHighlight(edges, 'd>c')?.nodes ?? [])]).toEqual(['d', 'c'])
  })

  it('lights one node for a task listing itself', () => {
    const loop: GraphEdge[] = [{ from: 'a', to: 'a', kind: 'related' }]
    expect([...(edgeHighlight(loop, 'a>a')?.nodes ?? [])]).toEqual(['a'])
  })

  it('lights nothing once the graph no longer has the hovered edge', () => {
    expect(edgeHighlight(edges, 'a>b')).toBeUndefined()
    expect(edgeHighlight([], 'c>b')).toBeUndefined()
  })
})

describe('dimmedNodes', () => {
  const ids = ['c', 'b', 'd', 'a', 'missing']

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
    expect(dimmedNodes(ids, edgeHighlight(edges, 'c>b'))).toEqual([
      false,
      false,
      true,
      true,
      true,
    ])
  })

  it('keeps a placeholder at an end of the edge lit, like a card', () => {
    const toMissing: GraphEdge[] = [
      { from: 'a', to: 'missing', kind: 'blockedBy' },
    ]
    expect(dimmedNodes(ids, edgeHighlight(toMissing, 'a>missing'))).toEqual([
      true,
      true,
      true,
      false,
      false,
    ])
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
