import { describe, expect, it } from 'vitest'
import type { TaskDto } from '@monorepo/server/src/messages'
import { layoutGraph } from '@monorepo/web/src/graphLayout'
import { DEPTHS, graphRules } from '@monorepo/web/src/graphBlockers'
import type { BlockerDepths } from '@monorepo/web/src/graphBlockers'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'
import {
  isInGraph,
  reachGraph,
  traverseGraph,
} from '@monorepo/web/src/taskGraph'
import type {
  GraphEdge,
  GraphLookup,
  GraphRules,
  TaskGraph,
} from '@monorepo/web/src/taskGraph'

// The Graph's rows once blockers are placed: a blocker below every shown
// task it blocks, whatever the Blockers control says

type Links = { blockedBy?: string[]; related?: string[] }

function task(id: string, links: Links): ParsedProjectTask {
  return {
    task: { id, path: `tasks/${id}.md` } as TaskDto,
    source: { kind: 'worktree', path: '/repo' },
    draft: false,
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

function lookupOf(links: Record<string, Links>): GraphLookup {
  return {
    tasks: new Map(
      Object.entries(links).map(([id, links]) => [id, task(id, links)])
    ),
    unreadable: new Set(),
  }
}

// The node ids from the top row down, those of one row joined by a space
function rowsOf(graph: TaskGraph | undefined): string[] {
  const rows = new Map<number, string[]>()
  for (const node of graph?.nodes ?? []) {
    rows.set(node.layer, [...(rows.get(node.layer) ?? []), node.id])
  }
  return [...rows]
    .sort(([a], [b]) => a - b)
    .map(([, ids]) => [...ids].sort().join(' '))
}

function layerOf(graph: TaskGraph | undefined, id: string): number | undefined {
  return graph?.nodes.find((node) => node.id === id)?.layer
}

const DOWN: GraphRules = { down: Infinity, up: 0 }
const UP: GraphRules = { down: 0, up: Infinity }
const BOTH_WAYS: GraphRules = { down: Infinity, up: Infinity }

// Every combination the Blockers control can set
const EVERY_SETTING: readonly BlockerDepths[] = DEPTHS.flatMap(
  ({ value: down }) => DEPTHS.map(({ value: up }) => ({ down, up }))
)

// The task from the report, "Set up a support email": Root is blocked by
// Support and Other, Other by Build, Build by Support
const SHARED_BLOCKER = lookupOf({
  root: { blockedBy: ['support', 'other'] },
  other: { blockedBy: ['build'] },
  build: { blockedBy: ['support'] },
  support: {},
})

describe('blockers in the Graph’s rows', () => {
  it('puts a blocker below every task it blocks, however short its path', () => {
    expect(rowsOf(traverseGraph('root', SHARED_BLOCKER, DOWN))).toEqual([
      'root',
      'other',
      'build',
      'support',
    ])
  })

  it('moves the tasks that list a blocked root up the same way', () => {
    // Root blocks Support and Other, Other blocks Build, Build blocks
    // Support: from the root, the same picture upside down
    const lookup = lookupOf({
      root: {},
      other: { blockedBy: ['root'] },
      build: { blockedBy: ['other'] },
      support: { blockedBy: ['root', 'build'] },
    })
    expect(rowsOf(traverseGraph('root', lookup, UP))).toEqual([
      'support',
      'build',
      'other',
      'root',
    ])
  })

  it('keeps both sides apart when links go both ways', () => {
    const lookup = lookupOf({
      root: { blockedBy: ['support', 'other'] },
      other: { blockedBy: ['build'] },
      build: { blockedBy: ['support'] },
      support: {},
      up1: { blockedBy: ['root'] },
      up2: { blockedBy: ['up1'] },
      up3: { blockedBy: ['root', 'up2'] },
    })
    expect(rowsOf(traverseGraph('root', lookup, BOTH_WAYS))).toEqual([
      'up3',
      'up2',
      'up1',
      'root',
      'other',
      'build',
      'support',
    ])
  })

  it('never draws a blocking link inside a row', () => {
    const lookup = lookupOf({
      root: { blockedBy: ['a', 'b'] },
      a: { blockedBy: ['b'] },
      b: {},
    })
    expect(rowsOf(traverseGraph('root', lookup, DOWN))).toEqual([
      'root',
      'a',
      'b',
    ])
  })

  it('moves a moved blocker’s own blockers down with it', () => {
    const lookup = lookupOf({
      root: { blockedBy: ['a', 'b'] },
      a: { blockedBy: ['c'] },
      b: { blockedBy: ['d'] },
      c: { blockedBy: ['e'] },
      e: { blockedBy: ['b'] },
      d: {},
    })
    expect(rowsOf(traverseGraph('root', lookup, DOWN))).toEqual([
      'root',
      'a',
      'c',
      'e',
      'b',
      'd',
    ])
  })

  it('leaves tasks with no shared blockers in their rows', () => {
    const lookup = lookupOf({
      root: { blockedBy: ['a', 'b'] },
      a: { blockedBy: ['c'] },
      b: { blockedBy: ['d'] },
      c: {},
      d: {},
      up: { blockedBy: ['root'] },
    })
    expect(traverseGraph('root', lookup, BOTH_WAYS)?.nodes).toEqual(
      reachGraph('root', lookup, BOTH_WAYS)?.nodes
    )
  })

  it('only counts a blocking link that’s drawn', () => {
    // Down 2: Build's link to Support isn't followed, so nothing moves
    // Support
    const rules: GraphRules = { down: 2, up: 0 }
    expect(rowsOf(traverseGraph('root', SHARED_BLOCKER, rules))).toEqual([
      'root',
      'other support',
      'build',
    ])
  })

  it('places placeholders by the same rule', () => {
    const lookup = lookupOf({
      root: { blockedBy: ['gone', 'a'] },
      a: { blockedBy: ['gone'] },
    })
    expect(rowsOf(traverseGraph('root', lookup, DOWN))).toEqual([
      'root',
      'a',
      'gone',
    ])
  })

  describe('in a cycle', () => {
    it('keeps the rule for every link the cycle allows', () => {
      // A and B block each other, and both have a link outside the cycle
      const lookup = lookupOf({
        root: { blockedBy: ['a', 'c'] },
        a: { blockedBy: ['b'] },
        b: { blockedBy: ['a', 'c'] },
        c: {},
        up: { blockedBy: ['b'] },
      })
      expect(rowsOf(traverseGraph('root', lookup, DOWN))).toEqual([
        'root',
        'a',
        'b',
        'c',
      ])
      const graph = traverseGraph('up', lookup, DOWN)
      expect(layerOf(graph, 'up')).toBeLessThan(layerOf(graph, 'b') ?? 0)
      expect(layerOf(graph, 'c')).toBeGreaterThan(layerOf(graph, 'b') ?? 0)
    })

    it('leaves a cycle through the root in the rows it has, in every direction', () => {
      const lookup = lookupOf({
        root: { blockedBy: ['a'] },
        a: { blockedBy: ['b'] },
        b: { blockedBy: ['root'] },
      })
      expect(rowsOf(traverseGraph('root', lookup, DOWN))).toEqual([
        'root',
        'a',
        'b',
      ])
      expect(rowsOf(traverseGraph('root', lookup, UP))).toEqual([
        'a',
        'b',
        'root',
      ])
    })

    it('keeps a task only paths going up reached above the root', () => {
      // A cycle through the root, cut short by the depths: V is one step
      // up and U two steps either way, a tie that puts it below. U's link
      // to V closes the cycle, so V stays on the side it was reached from.
      const lookup = lookupOf({
        root: { blockedBy: ['x'] },
        x: { blockedBy: ['u'] },
        u: { blockedBy: ['v'] },
        v: { blockedBy: ['root'] },
      })
      const rules: GraphRules = { down: 2, up: 2 }
      expect(reachGraph('root', lookup, rules)?.onlyAbove).toEqual(
        new Set(['v'])
      )
      expect(rowsOf(traverseGraph('root', lookup, rules))).toEqual([
        'v',
        'root',
        'x',
        'u',
      ])
    })

    it('leaves a task listing itself as it is', () => {
      const lookup = lookupOf({
        root: { blockedBy: ['root', 'a'] },
        a: { blockedBy: ['a'] },
      })
      const graph = traverseGraph('root', lookup, DOWN)
      expect(rowsOf(graph)).toEqual(['root', 'a'])
      expect(graph?.edges).toContainEqual({ from: 'a', to: 'a' })
    })
  })

  describe('for every setting and root', () => {
    // A small random generator with a seed, so a failure repeats
    function randomFrom(seed: number): () => number {
      let state = seed
      return () => {
        state = (state + 0x6d2b79f5) | 0
        let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
        mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
        return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
      }
    }

    // A graph of `size` tasks: blocking links going one way through them,
    // so many shared blockers, related links between any two, which the
    // Graph doesn't read, and with `cycles`, that many blocking links going
    // back
    function randomGraph(seed: number, size: number, cycles: number) {
      const random = randomFrom(seed)
      const ids = Array.from(
        { length: size },
        (_, index) => `t${String(index)}`
      )
      const links = Object.fromEntries(
        ids.map((id, index) => [
          id,
          {
            blockedBy: ids.slice(index + 1).filter(() => random() < 0.4),
            related: ids.filter((other) => other !== id && random() < 0.12),
          },
        ])
      )
      for (let count = 0; count < cycles; count++) {
        const from = ids[Math.floor(random() * size)] ?? ''
        const to = ids[Math.floor(random() * size)] ?? ''
        links[from]?.blockedBy.push(to)
      }
      return lookupOf(links)
    }

    // `lookup` with about a third of its tasks cancelled, each also
    // listing an id with no task, so a placeholder would give it away
    function withCancelled(lookup: GraphLookup, seed: number): GraphLookup {
      const random = randomFrom(seed)
      return {
        ...lookup,
        tasks: new Map(
          [...lookup.tasks].map(([id, task]) => [
            id,
            random() < 0.35
              ? {
                  ...task,
                  content: {
                    ...task.content,
                    status: 'cancelled' as const,
                    blockedBy: [...task.content.blockedBy, 'gone'],
                  },
                }
              : task,
          ])
        ),
      }
    }

    // `lookup` as if its cancelled tasks had never been there: no such
    // files, and no list naming them
    function withoutCancelled(lookup: GraphLookup): GraphLookup {
      const kept = [...lookup.tasks].filter(([, task]) => isInGraph(task))
      const left = (ids: readonly string[]) =>
        ids.filter((id) => {
          const task = lookup.tasks.get(id)
          return task === undefined || isInGraph(task)
        })
      return {
        ...lookup,
        tasks: new Map(
          kept.map(([id, task]) => [
            id,
            {
              ...task,
              content: {
                ...task.content,
                blockedBy: left(task.content.blockedBy),
              },
            },
          ])
        ),
      }
    }

    // `seeds` and every task reached from them along `next`
    function reachedFrom(
      seeds: readonly string[],
      edges: readonly GraphEdge[],
      next: (edge: GraphEdge) => [string, string]
    ): Set<string> {
      const reached = new Set(seeds)
      for (const id of reached) {
        for (const edge of edges) {
          const [from, to] = next(edge)
          if (from === id) reached.add(to)
        }
      }
      return reached
    }
    const blockersOf = (seeds: string[], edges: readonly GraphEdge[]) =>
      reachedFrom(seeds, edges, ({ from, to }) => [from, to])

    function expectRows(
      lookup: GraphLookup,
      root: string,
      choice: BlockerDepths
    ) {
      const rules = graphRules(choice)
      const message = `${root} ${JSON.stringify(choice)}`
      const graph = traverseGraph(root, lookup, rules)
      const reached = reachGraph(root, lookup, rules)
      if (graph === undefined || reached === undefined) {
        throw new Error(`No graph: ${message}`)
      }
      const rows = new Map(graph.nodes.map((node) => [node.id, node.layer]))
      const row = (id: string) => rows.get(id) ?? NaN
      const wrongLinks = (nodes: TaskGraph['nodes']) => {
        const layers = new Map(nodes.map((node) => [node.id, node.layer]))
        return graph.edges.filter(
          ({ from, to }) =>
            from !== to &&
            !blockersOf([to], graph.edges).has(from) &&
            (layers.get(to) ?? NaN) <= (layers.get(from) ?? NaN)
        )
      }

      // Only rows change
      expect(graph.edges, message).toEqual(reached.edges)
      expect(
        graph.nodes.map(({ id, kind }) => [id, kind]),
        message
      ).toEqual(reached.nodes.map(({ id, kind }) => [id, kind]))
      expect(row(root), message).toBe(0)

      // The rule, for every link on no cycle
      expect(wrongLinks(graph.nodes), message).toEqual([])

      // Rows that keep the rule stay
      const reachedRows = wrongLinks(reached.nodes)
      const cycles = graph.edges.some(
        ({ from, to }) => from !== to && blockersOf([to], graph.edges).has(from)
      )
      if (reachedRows.length === 0 && !cycles) {
        expect(graph.nodes, message).toEqual(reached.nodes)
      }

      // Nothing but the root in its row
      expect(
        graph.nodes.filter(({ id, layer }) => layer === 0 && id !== root),
        message
      ).toEqual([])
      if (cycles) return
      // The sides don't mix: what the root waits for is below it, what
      // waits for it above it
      const down = reachGraph(root, lookup, { ...rules, up: 0 })
      const up = reachGraph(root, lookup, { ...rules, down: 0 })
      for (const { id } of down?.nodes ?? []) {
        if (id !== root) expect(row(id), message).toBeGreaterThan(0)
      }
      for (const { id } of up?.nodes ?? []) {
        if (id !== root) expect(row(id), message).toBeLessThan(0)
      }
    }

    function expectEveryRoot(lookup: GraphLookup) {
      for (const [root, task] of lookup.tasks) {
        if (!isInGraph(task)) continue
        for (const choice of EVERY_SETTING) expectRows(lookup, root, choice)
      }
    }

    it('keeps the rule on the graph from the report', () => {
      expectEveryRoot(SHARED_BLOCKER)
    })

    it('keeps the rule on graphs with shared blockers', () => {
      for (let seed = 1; seed <= 10; seed++) {
        expectEveryRoot(randomGraph(seed, 7, 0))
      }
    })

    it('keeps the rule outside cycles', () => {
      for (let seed = 11; seed <= 16; seed++) {
        expectEveryRoot(randomGraph(seed, 7, 2))
      }
    })

    it('keeps the rule with cancelled tasks among them', () => {
      for (let seed = 1; seed <= 10; seed++) {
        expectEveryRoot(withCancelled(randomGraph(seed, 7, 0), seed))
      }
      for (let seed = 11; seed <= 16; seed++) {
        expectEveryRoot(withCancelled(randomGraph(seed, 7, 2), seed))
      }
    })

    it('reads links as if cancelled tasks weren’t there', () => {
      const shape = (graph: TaskGraph | undefined) => ({
        nodes: graph?.nodes.map(({ id, kind, layer }) => [id, kind, layer]),
        edges: graph?.edges,
      })
      for (let seed = 1; seed <= 16; seed++) {
        const lookup = withCancelled(
          randomGraph(seed, 7, seed > 10 ? 2 : 0),
          seed
        )
        const without = withoutCancelled(lookup)
        for (const choice of EVERY_SETTING) {
          const rules = graphRules(choice)
          for (const [root, task] of lookup.tasks) {
            const graph = traverseGraph(root, lookup, rules)
            if (!isInGraph(task)) {
              expect(graph).toBeUndefined()
              continue
            }
            expect(
              shape(graph),
              `${String(seed)} ${root} ${JSON.stringify(choice)}`
            ).toEqual(shape(traverseGraph(root, without, rules)))
          }
        }
      }
    })

    it('lays every blocked task out above its blockers', () => {
      for (let seed = 1; seed <= 10; seed++) {
        const lookup = randomGraph(seed, 9, 0)
        for (const rules of [DOWN, UP, BOTH_WAYS]) {
          for (const root of lookup.tasks.keys()) {
            const graph = traverseGraph(root, lookup, rules)
            if (graph === undefined) throw new Error(`No graph for ${root}`)
            const layout = layoutGraph(
              graph.nodes.map(({ id, layer }) => ({
                id,
                layer,
                width: 256,
                height: 60,
              })),
              graph.edges
            )
            for (const { from, to } of graph.edges) {
              const blocked = layout.nodes.get(from)
              const blocker = layout.nodes.get(to)
              if (blocked === undefined || blocker === undefined) {
                throw new Error(`Not laid out: ${from}>${to}`)
              }
              expect(blocked.y + blocked.height).toBeLessThan(blocker.y)
            }
          }
        }
      }
    })
  })
})
