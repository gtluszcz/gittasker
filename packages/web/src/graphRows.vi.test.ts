import { describe, expect, it } from 'vitest'
import type { TaskDto } from '@monorepo/server/src/messages'
import { layoutGraph } from '@monorepo/web/src/graphLayout'
import { DEPTHS, DIRECTIONS, graphRules } from '@monorepo/web/src/graphLinks'
import type { GraphLinkSettings } from '@monorepo/web/src/graphLinks'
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
// task it blocks, whatever the Links control says

type Links = { blockedBy?: string[]; related?: string[] }

function task(id: string, links: Links): ParsedProjectTask {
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

const EVERY_LINK: GraphRules = {
  direction: 'listed',
  depth: { blockedBy: Infinity, related: Infinity },
  consecutive: false,
  keepDirection: true,
}

// Every combination the Links control can set
const EVERY_SETTING: readonly GraphLinkSettings[] = [true, false].flatMap(
  (keepDirection) =>
    [true, false].flatMap((consecutive) =>
      DIRECTIONS.flatMap(({ value: direction }) =>
        DEPTHS.flatMap(({ value: blockedBy }) =>
          DEPTHS.map(({ value: related }) => ({
            direction,
            depth: { blockedBy, related },
            consecutive,
            keepDirection,
          }))
        )
      )
    )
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
    expect(rowsOf(traverseGraph('root', SHARED_BLOCKER, EVERY_LINK))).toEqual([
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
    expect(
      rowsOf(
        traverseGraph('root', lookup, { ...EVERY_LINK, direction: 'listing' })
      )
    ).toEqual(['support', 'build', 'other', 'root'])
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
    expect(
      rowsOf(
        traverseGraph('root', lookup, { ...EVERY_LINK, direction: 'both' })
      )
    ).toEqual(['up3', 'up2', 'up1', 'root', 'other', 'build', 'support'])
  })

  it('never draws a blocking link inside a row', () => {
    const lookup = lookupOf({
      root: { blockedBy: ['a', 'b'] },
      a: { blockedBy: ['b'] },
      b: {},
    })
    expect(rowsOf(traverseGraph('root', lookup, EVERY_LINK))).toEqual([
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
    expect(rowsOf(traverseGraph('root', lookup, EVERY_LINK))).toEqual([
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
      root: { blockedBy: ['a', 'b'], related: ['r'] },
      a: { blockedBy: ['c'] },
      b: { blockedBy: ['d'] },
      c: {},
      d: {},
      r: {},
      up: { blockedBy: ['root'] },
    })
    const rules: GraphRules = { ...EVERY_LINK, direction: 'both' }
    expect(traverseGraph('root', lookup, rules)?.nodes).toEqual(
      reachGraph('root', lookup, rules)?.nodes
    )
  })

  it('only counts a blocking link that’s drawn', () => {
    // Blocked by 2: Build's link to Support isn't followed, so nothing
    // moves Support
    const rules: GraphRules = {
      ...EVERY_LINK,
      depth: { blockedBy: 2, related: 0 },
    }
    expect(rowsOf(traverseGraph('root', SHARED_BLOCKER, rules))).toEqual([
      'root',
      'other support',
      'build',
    ])
  })

  it('doesn’t let a related link force a row', () => {
    // S moves down; T, related to it, stays where its path put it
    const lookup = lookupOf({
      root: { blockedBy: ['s', 'o'] },
      o: { blockedBy: ['b'] },
      b: { blockedBy: ['s'] },
      s: { related: ['t'] },
      t: {},
    })
    const graph = traverseGraph('root', lookup, EVERY_LINK)
    expect(layerOf(graph, 's')).toBe(3)
    expect(layerOf(graph, 't')).toBe(2)
  })

  it('lets blockedBy win over a related link', () => {
    // A is related to the root but blocked by it: above, though the
    // related link is followed down
    const lookup = lookupOf({
      root: { related: ['a'] },
      a: { blockedBy: ['root'] },
    })
    const graph = traverseGraph('root', lookup, {
      ...EVERY_LINK,
      direction: 'both',
    })
    expect(rowsOf(graph)).toEqual(['a', 'root'])
  })

  it('places placeholders by the same rule', () => {
    const lookup = lookupOf({
      root: { blockedBy: ['gone', 'a'] },
      a: { blockedBy: ['gone'] },
    })
    expect(rowsOf(traverseGraph('root', lookup, EVERY_LINK))).toEqual([
      'root',
      'a',
      'gone',
    ])
  })

  describe('with Keep each path’s direction, both ways', () => {
    it('keeps a task only paths going up reached above the root', () => {
      // V is related to the root; U is blocked by V and also two related
      // steps down, a tie that puts it below. Moving V below U would put
      // it on the side it wasn't reached from, so U goes up instead.
      const lookup = lookupOf({
        root: { related: ['x'] },
        x: { related: ['u'] },
        u: { blockedBy: ['v'] },
        v: { related: ['root'] },
      })
      const rules: GraphRules = {
        direction: 'both',
        depth: { blockedBy: 2, related: 2 },
        consecutive: false,
        keepDirection: true,
      }
      expect(layerOf(reachGraph('root', lookup, rules), 'u')).toBe(2)
      const graph = traverseGraph('root', lookup, rules)
      expect(rowsOf(graph)).toEqual(['u', 'v', 'root', 'x'])
    })

    it('moves a blocker to the side of the task it blocks when paths reach it there too', () => {
      // V is related to the root (one step up), and blocks A, which is
      // related to the root too (one step down): V goes below A
      const lookup = lookupOf({
        root: { related: ['a'] },
        a: { blockedBy: ['v'] },
        v: { related: ['root'] },
      })
      const rules: GraphRules = { ...EVERY_LINK, direction: 'both' }
      expect(layerOf(reachGraph('root', lookup, rules), 'v')).toBe(-1)
      expect(rowsOf(traverseGraph('root', lookup, rules))).toEqual([
        'root',
        'a',
        'v',
      ])
    })

    it('lets blockedBy win when only a related link says a task is below', () => {
      // A chain from the root up to A, cut short by the depth so paths
      // only reach A through its related link: A blocked, directly or
      // not, by the root is above it all the same
      const lookup = lookupOf({
        root: { related: ['a'] },
        a: { blockedBy: ['b'] },
        b: { blockedBy: ['c'] },
        c: { blockedBy: ['root'] },
      })
      const graph = traverseGraph('root', lookup, {
        direction: 'both',
        depth: { blockedBy: 2, related: 1 },
        consecutive: false,
        keepDirection: true,
      })
      expect(rowsOf(graph)).toEqual(['a', 'b', 'c', 'root'])
    })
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
      expect(rowsOf(traverseGraph('root', lookup, EVERY_LINK))).toEqual([
        'root',
        'a',
        'b',
        'c',
      ])
      const free: GraphRules = {
        ...EVERY_LINK,
        direction: 'both',
        keepDirection: false,
      }
      const graph = traverseGraph('root', lookup, free)
      expect(layerOf(graph, 'up')).toBeLessThan(layerOf(graph, 'b') ?? 0)
      expect(layerOf(graph, 'c')).toBeGreaterThan(layerOf(graph, 'b') ?? 0)
    })

    it('leaves a cycle through the root in the rows it has, in every direction', () => {
      const lookup = lookupOf({
        root: { blockedBy: ['a'] },
        a: { blockedBy: ['b'] },
        b: { blockedBy: ['root'] },
      })
      expect(rowsOf(traverseGraph('root', lookup, EVERY_LINK))).toEqual([
        'root',
        'a',
        'b',
      ])
      expect(
        rowsOf(
          traverseGraph('root', lookup, {
            ...EVERY_LINK,
            direction: 'listing',
          })
        )
      ).toEqual(['a', 'b', 'root'])
    })

    it('leaves a task listing itself as it is', () => {
      const lookup = lookupOf({
        root: { blockedBy: ['root', 'a'] },
        a: { blockedBy: ['a'] },
      })
      const graph = traverseGraph('root', lookup, EVERY_LINK)
      expect(rowsOf(graph)).toEqual(['root', 'a'])
      expect(graph?.edges).toContainEqual({
        from: 'a',
        to: 'a',
        kind: 'blockedBy',
      })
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
    // so many shared blockers, related links between any two, and with
    // `cycles`, that many blocking links going back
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
                    related: [...task.content.related, 'gone'],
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
                related: left(task.content.related),
              },
            },
          ])
        ),
      }
    }

    const blocking = (edges: readonly GraphEdge[]) =>
      edges.filter((edge) => edge.kind === 'blockedBy')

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
      reachedFrom(seeds, blocking(edges), ({ from, to }) => [from, to])
    const blockedByAny = (seeds: string[], edges: readonly GraphEdge[]) =>
      reachedFrom(seeds, blocking(edges), ({ from, to }) => [to, from])

    function expectRows(
      lookup: GraphLookup,
      root: string,
      choice: GraphLinkSettings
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
        return blocking(graph.edges).filter(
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
      const cycles = blocking(graph.edges).some(
        ({ from, to }) => from !== to && blockersOf([to], graph.edges).has(from)
      )
      if (reachedRows.length === 0 && !cycles) {
        expect(graph.nodes, message).toEqual(reached.nodes)
      }

      if (!rules.keepDirection) return
      // Nothing but the root in its row
      expect(
        graph.nodes.filter(({ id, layer }) => layer === 0 && id !== root),
        message
      ).toEqual([])
      if (cycles) return
      // The sides don't mix: a task reached only one way is on that side,
      // unless the blocking links drawn put it on the other
      const down = reachGraph(root, lookup, { ...rules, direction: 'listed' })
      const up = reachGraph(root, lookup, { ...rules, direction: 'listing' })
      const downIds = new Set(down?.nodes.map(({ id }) => id))
      const upIds = new Set(up?.nodes.map(({ id }) => id))
      const shown = graph.nodes.map(({ id }) => id).filter((id) => id !== root)
      const onlyDown = shown.filter((id) => downIds.has(id) && !upIds.has(id))
      const onlyUp = shown.filter((id) => upIds.has(id) && !downIds.has(id))
      const belowRoot = blockersOf([root], graph.edges)
      const aboveAnyway = blockedByAny(
        [root, ...onlyUp.filter((id) => !belowRoot.has(id))],
        graph.edges
      )
      for (const id of onlyUp) {
        if (!belowRoot.has(id)) expect(row(id), message).toBeLessThan(0)
      }
      for (const id of onlyDown) {
        if (!aboveAnyway.has(id)) expect(row(id), message).toBeGreaterThan(0)
      }
      // With paths of one kind only `related` links can't bend a side
      if (rules.consecutive) {
        for (const id of onlyUp) expect(row(id), message).toBeLessThan(0)
        for (const id of onlyDown) expect(row(id), message).toBeGreaterThan(0)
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
        for (const direction of ['listed', 'listing', 'both'] as const) {
          for (const root of lookup.tasks.keys()) {
            const graph = traverseGraph(root, lookup, {
              ...EVERY_LINK,
              direction,
            })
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
            for (const { from, to } of blocking(graph.edges)) {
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
