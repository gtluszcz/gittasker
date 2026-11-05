import { describe, expect, it } from 'vitest'
import type { TaskDto } from '@monorepo/server/src/messages'
import {
  layoutTaskGraph,
  routeLength,
  twoWayRelatedPairs,
} from '@monorepo/web/src/graphDrawing'
import { edgeKey, graphHighlight } from '@monorepo/web/src/graphHover'
import { layoutGraph } from '@monorepo/web/src/graphLayout'
import { DEPTHS, DIRECTIONS, graphRules } from '@monorepo/web/src/graphLinks'
import type { GraphLinkSettings } from '@monorepo/web/src/graphLinks'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'
import { traverseGraph } from '@monorepo/web/src/taskGraph'
import type {
  GraphEdge,
  GraphLookup,
  TaskGraph,
} from '@monorepo/web/src/taskGraph'

// The Graph's edges as drawn: each two-way related link once, the shorter
// route

function task(
  id: string,
  links: { blockedBy?: string[]; related?: string[] } = {}
): ParsedProjectTask {
  return {
    task: { id, path: `tasks/${id}.md` } as TaskDto,
    worktreePath: '/repo',
    content: {
      title: id,
      version: 8,
      status: 'to_do',
      updatedAt: '2026-11-02T10:00:00.000Z',
      summary: '',
      areas: [],
      related: links.related ?? [],
      pr: null,
      type: 'feature',
      createdAt: '2026-11-01T10:00:00.000Z',
      tags: [],
      blockedBy: links.blockedBy ?? [],
      description: '',
    },
  }
}

function lookupOf(tasks: ParsedProjectTask[]): GraphLookup {
  return {
    tasks: new Map(tasks.map((task) => [task.task.id, task])),
    unreadable: new Set(),
  }
}

const edge = (
  from: string,
  to: string,
  kind: GraphEdge['kind'] = 'related'
): GraphEdge => ({ from, to, kind })

// Every node a board card's size
function layoutNodes(graph: TaskGraph) {
  return graph.nodes.map(({ id, layer }) => ({
    id,
    layer,
    width: 256,
    height: 60,
  }))
}

const names = (edges: readonly GraphEdge[]) =>
  edges.map((edge) => `${edge.from}>${edge.to} ${edge.kind}`)

describe('twoWayRelatedPairs', () => {
  it('pairs the related edges between two tasks, one either way', () => {
    expect(
      twoWayRelatedPairs([
        edge('a', 'b'),
        edge('c', 'd'),
        edge('b', 'a'),
        edge('d', 'c'),
      ])
    ).toEqual([
      [0, 2],
      [1, 3],
    ])
  })

  it('leaves out one-way related links, blockedBy cycles, mixed kinds and a task listing itself', () => {
    expect(
      twoWayRelatedPairs([
        edge('a', 'b'),
        edge('s', 't', 'blockedBy'),
        edge('t', 's', 'blockedBy'),
        edge('u', 'v'),
        edge('v', 'u', 'blockedBy'),
        edge('w', 'w'),
      ])
    ).toEqual([])
  })
})

describe('routeLength', () => {
  it('adds up the segments of a route', () => {
    expect(routeLength([])).toBe(0)
    expect(routeLength([{ x: 0, y: 0 }])).toBe(0)
    expect(
      routeLength([
        { x: 10, y: 0 },
        { x: 10, y: 20 },
        { x: 40, y: 20 },
        { x: 40, y: 50 },
      ])
    ).toBe(80)
  })
})

describe('layoutTaskGraph', () => {
  it('draws two tasks related both ways as one line, running down between the cards', () => {
    const graph = traverseGraph(
      'a',
      lookupOf([task('a', { related: ['b'] }), task('b', { related: ['a'] })]),
      graphRules({
        direction: 'both',
        depth: { blockedBy: 'all', related: 'all' },
        consecutive: true,
        keepDirection: false,
      })
    )
    if (graph === undefined) throw new Error('No graph')
    expect(names(graph.edges)).toEqual(['a>b related', 'b>a related'])
    const nodes = layoutNodes(graph)
    const drawing = layoutTaskGraph(nodes, graph.edges)
    expect(names(drawing.edges)).toEqual(['a>b related'])
    // As laid out with both, the kept one was the shorter, by far: the
    // other left B's bottom and went round the rows back up to A
    const both = layoutGraph(nodes, graph.edges)
    const [kept, left] = both.edges.map(routeLength)
    expect(kept).toBeLessThan((left ?? 0) / 2)
    // Laid out again without the other: straight down from A to B
    const a = drawing.layout.nodes.get('a')
    const b = drawing.layout.nodes.get('b')
    expect(drawing.layout.edges).toHaveLength(1)
    expect(drawing.layout.edges[0]).toEqual([
      { x: (a?.x ?? 0) + 128, y: (a?.y ?? 0) + 60 },
      { x: (b?.x ?? 0) + 128, y: b?.y ?? 0 },
    ])
    expect(drawing.layout).toEqual(layoutGraph(nodes, drawing.edges))
  })

  it('keeps the later edge of a pair when its route is shorter', () => {
    // B above A: the edge from B, given second, runs down
    const nodes = [
      { id: 'a', layer: 1, width: 256, height: 60 },
      { id: 'b', layer: 0, width: 256, height: 60 },
    ]
    expect(
      names(layoutTaskGraph(nodes, [edge('a', 'b'), edge('b', 'a')]).edges)
    ).toEqual(['b>a related'])
  })

  it('keeps the shorter edge of a pair in one row', () => {
    // Both go down into the channel under the row and back up, one on a
    // track further down
    const nodes = [
      { id: 'a', layer: 0, width: 256, height: 60 },
      { id: 'b', layer: 0, width: 256, height: 60 },
    ]
    for (const edges of [
      [edge('a', 'b'), edge('b', 'a')],
      [edge('b', 'a'), edge('a', 'b')],
    ]) {
      const lengths = layoutGraph(nodes, edges).edges.map(routeLength)
      const shorter = (lengths[0] ?? 0) <= (lengths[1] ?? 0) ? 0 : 1
      expect(lengths[0]).not.toBe(lengths[1])
      expect(layoutTaskGraph(nodes, edges).edges).toEqual([edges[shorter]])
    }
  })

  it('keeps the earlier edge of a pair when both routes are as long', () => {
    // Neither has a route: its tasks aren't laid out
    const nodes = [{ id: 'c', layer: 0, width: 256, height: 60 }]
    expect(
      names(layoutTaskGraph(nodes, [edge('b', 'a'), edge('a', 'b')]).edges)
    ).toEqual(['b>a related'])
  })

  it('draws every other edge as it is, with the same layout', () => {
    const nodes = ['a', 'b', 's', 't', 'u', 'v', 'w'].map((id, index) => ({
      id,
      layer: index % 2,
      width: 256,
      height: 60,
    }))
    const edges = [
      edge('a', 'b'),
      edge('s', 't', 'blockedBy'),
      edge('t', 's', 'blockedBy'),
      edge('u', 'v'),
      edge('v', 'u', 'blockedBy'),
      edge('w', 'w'),
    ]
    const drawing = layoutTaskGraph(nodes, edges)
    expect(drawing.edges).toBe(edges)
    expect(drawing.layout).toEqual(layoutGraph(nodes, edges))
  })

  describe('in every Links setting', () => {
    // A chain of tasks related both ways (p, q, r), one related both ways
    // to the root, a blockedBy cycle (s, t), a related link one way with
    // a blockedBy the other (u, v), a one-way related link (x), a task
    // listing itself (w) and one related both ways to a gone task's lister
    const tasks = [
      task('root', {
        related: ['p', 'x', 'w', 'u'],
        blockedBy: ['s'],
      }),
      task('p', { related: ['root', 'q'] }),
      task('q', { related: ['p', 'r'] }),
      task('r', { related: ['q'], blockedBy: ['gone'] }),
      task('s', { blockedBy: ['t'], related: ['t'] }),
      task('t', { blockedBy: ['s'], related: ['s'] }),
      task('u', { related: ['v'] }),
      task('v', { blockedBy: ['u'] }),
      task('w', { related: ['w'] }),
      task('x'),
    ]
    const lookup = lookupOf(tasks)
    const choices: GraphLinkSettings[] = [true, false].flatMap((keep) =>
      [true, false].flatMap((consecutive) =>
        DIRECTIONS.flatMap(({ value: direction }) =>
          DEPTHS.flatMap(({ value: blockedBy }) =>
            DEPTHS.map(({ value: related }) => ({
              direction,
              depth: { blockedBy, related },
              consecutive,
              keepDirection: keep,
            }))
          )
        )
      )
    )
    const unordered = (edge: GraphEdge) => [edge.from, edge.to].sort().join('-')

    it('leaves out exactly the longer edge of each two-way related pair, and nothing else', () => {
      let merged = 0
      for (const choice of choices) {
        for (const root of ['root', 'p', 'q', 's', 'u', 'v']) {
          const graph = traverseGraph(root, lookup, graphRules(choice))
          if (graph === undefined) throw new Error(`No graph for ${root}`)
          const message = `${root} ${JSON.stringify(choice)}`
          const nodes = layoutNodes(graph)
          const both = layoutGraph(nodes, graph.edges)
          const drawing = layoutTaskGraph(nodes, graph.edges)
          // Related edges both ways in the graph
          const twoWay = graph.edges.filter(
            (one) =>
              one.kind === 'related' &&
              one.from !== one.to &&
              graph.edges.some(
                (other) =>
                  other.kind === 'related' &&
                  other.from === one.to &&
                  other.to === one.from
              )
          )
          const left = graph.edges.filter((one) => !drawing.edges.includes(one))
          expect(left.length * 2, message).toBe(twoWay.length)
          merged += left.length
          // Every other edge is drawn, in the graph's order
          expect(drawing.edges, message).toEqual(
            graph.edges.filter((one) => !left.includes(one))
          )
          for (const gone of left) {
            expect(twoWay, message).toContain(gone)
            const kept = drawing.edges.find(
              (one) => one.from === gone.to && one.to === gone.from
            )
            if (kept === undefined) throw new Error(`No pair: ${message}`)
            expect(kept.kind, message).toBe('related')
            // The kept one's route was the shorter (the earlier when as
            // long), and runs down from the upper task when they're in
            // different rows
            const keptLength = routeLength(
              both.edges[graph.edges.indexOf(kept)] ?? []
            )
            const goneLength = routeLength(
              both.edges[graph.edges.indexOf(gone)] ?? []
            )
            expect(keptLength, message).toBeLessThanOrEqual(goneLength)
            if (keptLength === goneLength) {
              expect(graph.edges.indexOf(kept), message).toBeLessThan(
                graph.edges.indexOf(gone)
              )
            }
            const layer = (id: string) =>
              graph.nodes.find((node) => node.id === id)?.layer ?? 0
            if (layer(kept.from) !== layer(kept.to)) {
              expect(layer(kept.from), message).toBeLessThan(layer(kept.to))
            }
          }
          // One drawn line per pair of tasks and kind, except blockedBy
          // cycles; each with a route
          const relatedPairs = drawing.edges
            .filter((one) => one.kind === 'related')
            .map(unordered)
          expect(new Set(relatedPairs).size, message).toBe(relatedPairs.length)
          expect(drawing.layout.edges, message).toHaveLength(
            drawing.edges.length
          )
          expect(drawing.layout).toEqual(layoutGraph(nodes, drawing.edges))

          // Hover: the kept line lights both its cards, and either card
          // lights it; edge keys stay unique
          const keys = drawing.edges.map(edgeKey)
          expect(new Set(keys).size, message).toBe(keys.length)
          const shown = { nodes: graph.nodes, edges: drawing.edges }
          for (const gone of left) {
            const key = `${gone.to}>${gone.from}`
            expect(
              graphHighlight(shown, { kind: 'edge', key })?.nodes,
              message
            ).toEqual(new Set([gone.from, gone.to]))
            for (const id of [gone.from, gone.to]) {
              const highlight = graphHighlight(shown, { kind: 'node', id })
              expect(highlight?.edges.has(key), message).toBe(true)
              expect(highlight?.edges.has(edgeKey(gone)), message).toBe(false)
            }
          }
        }
      }
      // The fixture has two-way pairs in many of the settings
      expect(merged).toBeGreaterThan(100)
    })

    it('keeps both arrows of a blockedBy cycle and both lines of mixed kinds', () => {
      for (const choice of choices) {
        for (const root of ['root', 's', 'u']) {
          const graph = traverseGraph(root, lookup, graphRules(choice))
          if (graph === undefined) throw new Error(`No graph for ${root}`)
          const drawn = names(
            layoutTaskGraph(layoutNodes(graph), graph.edges).edges
          )
          const message = `${root} ${JSON.stringify(choice)}`
          for (const name of [
            's>t blockedBy',
            't>s blockedBy',
            'u>v related',
            'v>u blockedBy',
            'root>x related',
            'w>w related',
          ]) {
            expect(drawn.includes(name), `${name}: ${message}`).toBe(
              names(graph.edges).includes(name)
            )
          }
        }
      }
    })
  })
})
