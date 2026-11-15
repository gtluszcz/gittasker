import { describe, expect, it } from 'vitest'
import type { TaskDto } from '@monorepo/server/src/messages'
import {
  BLOCKER_WAYS,
  changedBlockerDepths,
  DEFAULT_BLOCKER_DEPTHS,
  DEPTHS,
  describeBlockerDepths,
  graphRules,
} from '@monorepo/web/src/graphBlockers'
import { edgeShape } from '@monorepo/web/src/edgePath'
import { layoutGraph } from '@monorepo/web/src/graphLayout'
import type { Point } from '@monorepo/web/src/graphLayout'
import type { BlockerDepths } from '@monorepo/web/src/graphBlockers'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'
import {
  DEFAULT_GRAPH_RULES,
  reachGraph,
  traverseGraph,
} from '@monorepo/web/src/taskGraph'
import type {
  GraphLookup,
  GraphRules,
  GraphStep,
} from '@monorepo/web/src/taskGraph'

// The Graph's Blockers control: its choices as the traversal's rules, and
// what its button says

function task(
  id: string,
  links: {
    blockedBy?: string[]
    related?: string[]
    status?: ParsedProjectTask['content']['status']
  } = {}
): ParsedProjectTask {
  return {
    task: { id, path: `tasks/${id}.md` } as TaskDto,
    source: { kind: 'worktree', path: '/repo' },
    draft: false,
    content: {
      title: id,
      version: 8,
      status: links.status ?? 'to_do',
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

// Every combination the panel can set
const EVERY_SETTING: readonly BlockerDepths[] = DEPTHS.flatMap(
  ({ value: down }) => DEPTHS.map(({ value: up }) => ({ down, up }))
)

describe('graphRules', () => {
  it('starts with every blocker and nothing above the root', () => {
    expect(DEFAULT_BLOCKER_DEPTHS).toEqual({ down: 'all', up: 'off' })
    expect(graphRules(DEFAULT_BLOCKER_DEPTHS)).toEqual(DEFAULT_GRAPH_RULES)
  })

  it('turns each depth choice into its number of steps', () => {
    expect(
      DEPTHS.map(({ value }) => graphRules({ down: value, up: value }))
    ).toEqual([
      { down: 0, up: 0 },
      { down: 1, up: 1 },
      { down: 2, up: 2 },
      { down: 3, up: 3 },
      { down: Infinity, up: Infinity },
    ])
  })

  it('sets each way on its own', () => {
    expect(graphRules({ down: 'off', up: '2' })).toEqual({ down: 0, up: 2 })
    expect(graphRules({ down: '3', up: 'all' })).toEqual({
      down: 3,
      up: Infinity,
    })
  })

  describe('in the traversal', () => {
    // C waits for B and D, B for A; D and E block each other; X and R3 wait
    // for C and A; a cancelled task listed by B and listing A, an id with
    // no task and a task nothing else reaches, none of which any of the
    // tests below ever see; and related links that reach R1 and R2, which
    // no blocking link does
    const tasks = [
      task('a', { related: ['r1'] }),
      task('b', { blockedBy: ['a', 'k'], related: ['c'] }),
      task('c', { blockedBy: ['b', 'd'], related: ['k', 'r2'] }),
      task('k', { status: 'cancelled', blockedBy: ['only', 'a', 'gone'] }),
      task('only'),
      task('d', { blockedBy: ['e'] }),
      task('e', { blockedBy: ['d'], related: ['c'] }),
      task('r1', { related: ['r2', 'a'] }),
      task('r2', { related: ['c'] }),
      task('r3', { blockedBy: ['a'] }),
      task('x', { blockedBy: ['c'], related: ['r1'] }),
    ]
    const lookup: GraphLookup = {
      tasks: new Map(tasks.map((task) => [task.task.id, task])),
      unreadable: new Set(),
    }
    const ROOTS = ['a', 'b', 'c', 'e', 'x', 'only']

    // The longest walk the brute force tries: longer than any shortest
    // path in the fixture, so it never decides the result
    const MAX_STEPS = 9

    // The graph by brute force: every walk from the root of up to
    // `MAX_STEPS` links, all one way, as many steps as that way's rule
    // says. A step down (to a blocker) is a row lower, a step up (to a
    // task it blocks) a row higher. A walk never steps onto a cancelled
    // task. Each node's layer is its shortest walk's row, of shortest
    // walks in different rows the lower one. The root stays in row 0. The
    // edges are every link a walk takes.
    function expectedGraph(
      root: string,
      rules: GraphRules
    ): { layers: Map<string, number>; edges: string[] } {
      const cancelled = (id: string) =>
        lookup.tasks.get(id)?.content.status === 'cancelled'
      const linksOf = (id: string, way: GraphStep) =>
        way === 'down'
          ? (lookup.tasks.get(id)?.content.blockedBy ?? []).map((to) => ({
              to,
              edge: `${id}>${to}`,
            }))
          : tasks
              .filter((other) => other.content.blockedBy.includes(id))
              .map((other) => ({
                to: other.task.id,
                edge: `${other.task.id}>${id}`,
              }))
      const best = new Map([[root, { steps: 0, row: 0 }]])
      const edges = new Set<string>()
      const walk = (id: string, steps: number, way: GraphStep) => {
        if (steps === MAX_STEPS || steps >= rules[way]) return
        for (const { to, edge } of linksOf(id, way)) {
          if (cancelled(to)) continue
          edges.add(edge)
          const next = {
            steps: steps + 1,
            row: way === 'down' ? steps + 1 : -(steps + 1),
          }
          const known = best.get(to)
          if (
            to !== root &&
            (known === undefined ||
              next.steps < known.steps ||
              (next.steps === known.steps && next.row > known.row))
          ) {
            best.set(to, next)
          }
          walk(to, next.steps, way)
        }
      }
      walk(root, 0, 'down')
      walk(root, 0, 'up')
      return {
        layers: new Map([...best].map(([id, { row }]) => [id, row])),
        edges: [...edges].sort(),
      }
    }

    it('gives every combination of depths the graph its rules describe', () => {
      for (const choice of EVERY_SETTING) {
        const rules = graphRules(choice)
        for (const root of ROOTS) {
          const graph = reachGraph(root, lookup, rules)
          const expected = expectedGraph(root, rules)
          const message = `${root} ${JSON.stringify(choice)}`
          expect(
            new Map(graph?.nodes.map((node) => [node.id, node.layer])),
            message
          ).toEqual(expected.layers)
          expect(
            graph?.edges.map((edge) => `${edge.from}>${edge.to}`).sort(),
            message
          ).toEqual(expected.edges)
          // Placing the blockers only moves rows
          const shown = traverseGraph(root, lookup, rules)
          expect(
            shown?.nodes.map((node) => node.id),
            message
          ).toEqual(graph?.nodes.map((node) => node.id))
          expect(shown?.edges, message).toEqual(graph?.edges)
        }
      }
    })

    it('never shows a related task or line, in any setting', () => {
      for (const choice of EVERY_SETTING) {
        const rules = graphRules(choice)
        for (const root of ROOTS) {
          const graph = traverseGraph(root, lookup, rules)
          const message = `${root} ${JSON.stringify(choice)}`
          const shown = graph?.nodes.map((node) => node.id) ?? []
          expect(shown, message).not.toContain('r1')
          expect(shown, message).not.toContain('r2')
          for (const { from, to } of graph?.edges ?? []) {
            expect(
              lookup.tasks.get(from)?.content.blockedBy,
              message
            ).toContain(to)
          }
        }
      }
    })

    it('never shows a cancelled task, or what only it leads to', () => {
      for (const choice of EVERY_SETTING) {
        const rules = graphRules(choice)
        for (const root of ROOTS) {
          const graph = traverseGraph(root, lookup, rules)
          const message = `${root} ${JSON.stringify(choice)}`
          const shown = graph?.nodes.map((node) => node.id) ?? []
          expect(shown, message).not.toContain('k')
          expect(shown, message).not.toContain('gone')
          if (root !== 'only') expect(shown, message).not.toContain('only')
          expect(
            graph?.edges.filter(({ from, to }) => from === 'k' || to === 'k'),
            message
          ).toEqual([])
        }
        expect(traverseGraph('k', lookup, rules)).toBeUndefined()
      }
    })

    it('shows just the root with both off', () => {
      const graph = traverseGraph(
        'c',
        lookup,
        graphRules({ down: 'off', up: 'off' })
      )
      expect(graph?.nodes.map((node) => node.id)).toEqual(['c'])
      expect(graph?.edges).toEqual([])
    })

    it('follows "What waits for it" up from the root', () => {
      const up = graphRules({ down: 'off', up: 'all' })
      // Nothing waits for X
      expect(
        traverseGraph('x', lookup, up)?.nodes.map((node) => node.id)
      ).toEqual(['x'])
      // A blocks B and R3, B blocks C, C blocks X; the edges still run from
      // the task that lists the blocker
      expect(traverseGraph('a', lookup, up)?.edges).toEqual([
        { from: 'b', to: 'a' },
        { from: 'r3', to: 'a' },
        { from: 'c', to: 'b' },
        { from: 'x', to: 'c' },
      ])
    })

    describe('arrowheads', () => {
      // The point an arrowhead's path starts at: its tip
      function tipOf(arrow: string): Point {
        const match = /^M(-?[\d.]+) (-?[\d.]+)L/.exec(arrow)
        if (match === null) throw new Error(`Not an arrowhead: ${arrow}`)
        return { x: Number(match[1]), y: Number(match[2]) }
      }

      // From each root, each way and both: each edge's arrowhead has its
      // tip where the route meets the blocked task (the edge's `from`,
      // which lists the blocker), on that task's bottom, pointing up
      function expectArrowheads(lookup: GraphLookup, roots: string[]) {
        const choices: BlockerDepths[] = [
          { down: 'all', up: 'off' },
          { down: 'off', up: 'all' },
          { down: 'all', up: 'all' },
        ]
        for (const choice of choices) {
          for (const root of roots) {
            const graph = traverseGraph(root, lookup, graphRules(choice))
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
            graph.edges.forEach((edge, index) => {
              const route = layout.edges[index] ?? []
              const shape = edgeShape(route)
              const message = `${JSON.stringify(choice)} from ${root}: ${edge.from}>${edge.to}`
              const blocked = layout.nodes.get(edge.from)
              const start = route[0]
              if (shape === undefined || !blocked || !start) {
                throw new Error(`No arrowhead: ${message}`)
              }
              const tip = tipOf(shape.arrow)
              expect(tip.x, message).toBeCloseTo(start.x, 2)
              expect(tip.y, message).toBeCloseTo(start.y, 2)
              // On the blocked task's bottom, pointing up into it: every
              // arrow points upward, from the blocker below
              const onBlockedBottom =
                Math.abs(tip.y - (blocked.y + blocked.height)) < 0.01 &&
                tip.x >= blocked.x - 0.01 &&
                tip.x <= blocked.x + blocked.width + 0.01
              expect(onBlockedBottom, message).toBe(true)
              const base = [...shape.arrow.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)]
                .slice(1)
                .map((match) => Number(match[2]))
              expect(base.length, message).toBeGreaterThan(0)
              for (const y of base) expect(y, message).toBeGreaterThan(tip.y)
            })
          }
        }
      }

      it('point from the blocker to the blocked task, every way', () => {
        expectArrowheads(lookup, ['a', 'b', 'c', 'd', 'e', 'x'])
      })

      it('keep the rule for a task listing itself', () => {
        expectArrowheads(
          {
            tasks: new Map(
              [task('s', { blockedBy: ['s', 't'] }), task('t')].map((task) => [
                task.task.id,
                task,
              ])
            ),
            unreadable: new Set(),
          },
          ['s', 't']
        )
      })
    })
  })
})

describe('BLOCKER_WAYS', () => {
  it('lists down, then up, in plain words', () => {
    expect(BLOCKER_WAYS).toEqual([
      { way: 'down', label: 'What it waits for' },
      { way: 'up', label: 'What waits for it' },
    ])
  })
})

describe('changedBlockerDepths', () => {
  it('counts the depths that differ from the start', () => {
    expect(changedBlockerDepths(DEFAULT_BLOCKER_DEPTHS)).toBe(0)
    expect(changedBlockerDepths({ down: '2', up: 'off' })).toBe(1)
    expect(changedBlockerDepths({ down: 'all', up: '1' })).toBe(1)
    expect(changedBlockerDepths({ down: 'off', up: 'all' })).toBe(2)
  })

  it('is 0 only for the start', () => {
    const unchanged = EVERY_SETTING.filter(
      (choice) => changedBlockerDepths(choice) === 0
    )
    expect(unchanged).toEqual([DEFAULT_BLOCKER_DEPTHS])
  })
})

describe('describeBlockerDepths', () => {
  it('names each way’s depth', () => {
    expect(describeBlockerDepths(DEFAULT_BLOCKER_DEPTHS)).toBe(
      'What it waits for: All; What waits for it: Off'
    )
    expect(describeBlockerDepths({ down: '1', up: '3' })).toBe(
      'What it waits for: 1; What waits for it: 3'
    )
  })
})
