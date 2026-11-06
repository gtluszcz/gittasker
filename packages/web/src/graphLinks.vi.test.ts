import { describe, expect, it } from 'vitest'
import type { TaskDto } from '@monorepo/server/src/messages'
import {
  changedLinkSettings,
  DEFAULT_LINK_SETTINGS,
  DEPTHS,
  describeLinkSettings,
  DIRECTIONS,
  graphRules,
  keepsDirection,
  LINK_KIND_STYLES,
} from '@monorepo/web/src/graphLinks'
import { edgeShape } from '@monorepo/web/src/edgePath'
import { layoutGraph } from '@monorepo/web/src/graphLayout'
import type { Point } from '@monorepo/web/src/graphLayout'
import type {
  DepthChoice,
  GraphLinkSettings,
} from '@monorepo/web/src/graphLinks'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'
import {
  DEFAULT_GRAPH_RULES,
  LINK_KINDS,
  reachGraph,
  traverseGraph,
} from '@monorepo/web/src/taskGraph'
import type {
  GraphLookup,
  GraphRules,
  LinkKind,
} from '@monorepo/web/src/taskGraph'

// The Graph's Links control: its choices as the traversal's rules, and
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
    worktreePath: '/repo',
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

const settings = (
  direction: GraphLinkSettings['direction'],
  blockedBy: DepthChoice,
  related: DepthChoice,
  consecutive = true,
  keepDirection = true
): GraphLinkSettings => ({
  direction,
  depth: { blockedBy, related },
  consecutive,
  keepDirection,
})

// Every combination the panel can set
const EVERY_SETTING: readonly GraphLinkSettings[] = [true, false].flatMap(
  (keep) =>
    [true, false].flatMap((rule) =>
      DIRECTIONS.flatMap(({ value: direction }) =>
        DEPTHS.flatMap(({ value: blockedBy }) =>
          DEPTHS.map(({ value: related }) =>
            settings(direction, blockedBy, related, rule, keep)
          )
        )
      )
    )
)

describe('graphRules', () => {
  it('starts with the default rules: listed, Blocked by all the way, Related one step, consecutive links', () => {
    expect(DEFAULT_LINK_SETTINGS).toEqual(settings('listed', 'all', '1'))
    expect(graphRules(DEFAULT_LINK_SETTINGS)).toEqual(DEFAULT_GRAPH_RULES)
  })

  it('turns each depth choice into its number of steps', () => {
    const depths = DEPTHS.map(
      ({ value }) => graphRules(settings('listed', value, value)).depth
    )
    expect(depths).toEqual([
      { blockedBy: 0, related: 0 },
      { blockedBy: 1, related: 1 },
      { blockedBy: 2, related: 2 },
      { blockedBy: 3, related: 3 },
      { blockedBy: Infinity, related: Infinity },
    ])
  })

  it('keeps the direction and sets each kind on its own', () => {
    expect(graphRules(settings('both', 'off', '2'))).toEqual({
      direction: 'both',
      depth: { blockedBy: 0, related: 2 },
      consecutive: true,
      keepDirection: true,
    })
    expect(graphRules(settings('listing', '3', 'all', false, false))).toEqual({
      direction: 'listing',
      depth: { blockedBy: 3, related: Infinity },
      consecutive: false,
      keepDirection: false,
    })
  })

  describe('in the traversal', () => {
    // C blocked by B, B by A; a chain of related tasks from A; a task
    // related to C; a cycle through D and E; a cancelled task listed by B
    // and C, and listing A, an id with no task and a task nothing else
    // reaches, none of which any of the tests below ever see
    const tasks = [
      task('a', { related: ['r1'] }),
      task('b', { blockedBy: ['a', 'k'] }),
      task('c', { blockedBy: ['b'], related: ['d', 'k'] }),
      task('k', {
        status: 'cancelled',
        blockedBy: ['only'],
        related: ['a', 'gone'],
      }),
      task('only'),
      task('d', { blockedBy: ['e'] }),
      task('e', { related: ['d', 'c'] }),
      task('r1', { related: ['r2'] }),
      task('r2', { related: ['r3'] }),
      task('r3', { blockedBy: ['a'] }),
      task('x', { related: ['c'] }),
    ]
    const lookup: GraphLookup = {
      tasks: new Map(tasks.map((task) => [task.task.id, task])),
      unreadable: new Set(),
    }

    // The longest walk the brute force tries: longer than any shortest
    // path in the fixture, so it never decides the result
    const MAX_STEPS = 9

    // The graph by brute force: every walk from the root of up to
    // `MAX_STEPS` links, in the directions the rules follow, where a link
    // of a kind is taken only as one of the first `depth` steps, with
    // `consecutive` only if it's the walk's first link's kind, and with
    // `keepDirection` only the way the walk's first step went. A step
    // down (to a listed task) is a row lower, a step up (to a listing
    // task) a row higher. A walk never steps onto a cancelled task. Each
    // node's layer is its shortest walk's row;
    // of shortest walks in different rows, one below the root wins, then
    // one in its row, then the nearest the root. The root stays in row 0.
    // The edges are every link a walk takes (one per pair, `blockedBy`
    // when both kinds join it).
    function expectedGraph(
      root: string,
      rules: GraphRules
    ): { layers: Map<string, number>; edges: string[] } {
      type Step = 'down' | 'up'
      const linksOf = (id: string, kind: LinkKind) => [
        ...(rules.direction === 'listing'
          ? []
          : (lookup.tasks.get(id)?.content[kind] ?? []).map((to) => ({
              to,
              edge: `${id}>${to}`,
              step: 'down' as Step,
            }))),
        ...(rules.direction === 'listed'
          ? []
          : tasks
              .filter((other) => other.content[kind].includes(id))
              .map((other) => ({
                to: other.task.id,
                edge: `${other.task.id}>${id}`,
                step: 'up' as Step,
              }))),
      ]
      const cancelled = (id: string) =>
        lookup.tasks.get(id)?.content.status === 'cancelled'
      const links = (id: string, kind: LinkKind) =>
        linksOf(id, kind).filter(({ to }) => !cancelled(to))
      // Smaller is better: below the root, its row, above; then nearer
      const rank = (row: number) =>
        (row > 0 ? 0 : row === 0 ? 1 : 2) * 1000 + Math.abs(row)
      const best = new Map([[root, { steps: 0, row: 0 }]])
      const edges = new Map<string, LinkKind>()
      const walk = (
        id: string,
        steps: number,
        row: number,
        first: LinkKind | undefined,
        way: Step | undefined
      ) => {
        if (steps === MAX_STEPS) return
        for (const kind of LINK_KINDS) {
          if (steps >= rules.depth[kind]) continue
          if (rules.consecutive && first !== undefined && kind !== first) {
            continue
          }
          for (const { to, edge, step } of links(id, kind)) {
            if (rules.keepDirection && way !== undefined && step !== way) {
              continue
            }
            if (edges.get(edge) !== 'blockedBy') edges.set(edge, kind)
            const next = {
              steps: steps + 1,
              row: row + (step === 'down' ? 1 : -1),
            }
            const known = best.get(to)
            if (
              to !== root &&
              (known === undefined ||
                next.steps < known.steps ||
                (next.steps === known.steps &&
                  rank(next.row) < rank(known.row)))
            ) {
              best.set(to, next)
            }
            walk(to, next.steps, next.row, first ?? kind, way ?? step)
          }
        }
      }
      walk(root, 0, 0, undefined, undefined)
      return {
        layers: new Map([...best].map(([id, { row }]) => [id, row])),
        edges: [...edges].map(([edge, kind]) => `${edge} ${kind}`).sort(),
      }
    }

    it('gives every combination of settings the graph its rules describe', () => {
      for (const choice of EVERY_SETTING) {
        const rules = graphRules(choice)
        for (const root of ['a', 'b', 'c', 'e', 'only']) {
          const graph = reachGraph(root, lookup, rules)
          const expected = expectedGraph(root, rules)
          const message = `${root} ${JSON.stringify(choice)}`
          expect(
            new Map(graph?.nodes.map((node) => [node.id, node.layer])),
            message
          ).toEqual(expected.layers)
          expect(
            graph?.edges
              .map((edge) => `${edge.from}>${edge.to} ${edge.kind}`)
              .sort(),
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

    it('never shows a cancelled task, or what only it leads to', () => {
      for (const choice of EVERY_SETTING) {
        const rules = graphRules(choice)
        for (const root of ['a', 'b', 'c', 'e', 'only']) {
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

    it('shows just the root with both kinds off', () => {
      for (const { value: direction } of DIRECTIONS) {
        const graph = traverseGraph(
          'c',
          lookup,
          graphRules(settings(direction, 'off', 'off'))
        )
        expect(graph?.nodes.map((node) => node.id)).toEqual(['c'])
        expect(graph?.edges).toEqual([])
      }
    })

    it('follows "Tasks that list it" up from the listed task', () => {
      const listing = graphRules(settings('listing', 'all', 'off'))
      // Nothing lists C as a blocker
      expect(
        traverseGraph('c', lookup, listing)?.nodes.map((node) => node.id)
      ).toEqual(['c'])
      // A blocks B, which blocks C; the edges still run from the task that
      // lists the link
      expect(traverseGraph('a', lookup, listing)?.edges).toEqual([
        { from: 'b', to: 'a', kind: 'blockedBy' },
        { from: 'r3', to: 'a', kind: 'blockedBy' },
        { from: 'c', to: 'b', kind: 'blockedBy' },
      ])
    })

    describe('arrowheads', () => {
      // The point an arrowhead's path starts at: its tip
      function tipOf(arrow: string): Point {
        const match = /^M(-?[\d.]+) (-?[\d.]+)L/.exec(arrow)
        if (match === null) throw new Error(`Not an arrowhead: ${arrow}`)
        return { x: Number(match[1]), y: Number(match[2]) }
      }

      // From each root, in every direction, with every link followed,
      // paths keeping their direction or not: each blockedBy edge's
      // arrowhead has its tip where the route meets the blocked task (the
      // edge's `from`, which lists the blocker), on that task's bottom,
      // pointing up, and no related edge has one
      function expectArrowheads(lookup: GraphLookup, roots: string[]) {
        for (const { value: direction } of DIRECTIONS) {
          for (const [root, keep] of roots.flatMap((root) =>
            [true, false].map((keep) => [root, keep] as const)
          )) {
            const graph = traverseGraph(
              root,
              lookup,
              graphRules(settings(direction, 'all', 'all', false, keep))
            )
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
              const shape = edgeShape(route, LINK_KIND_STYLES[edge.kind].arrow)
              const message = `${direction} from ${root}: ${edge.from}>${edge.to} ${edge.kind}`
              if (edge.kind === 'related') {
                expect(shape?.arrow, message).toBeUndefined()
                return
              }
              const blocked = layout.nodes.get(edge.from)
              const start = route[0]
              if (shape?.arrow === undefined || !blocked || !start) {
                throw new Error(`No arrowhead: ${message}`)
              }
              const tip = tipOf(shape.arrow)
              expect(tip.x, message).toBeCloseTo(start.x, 2)
              expect(tip.y, message).toBeCloseTo(start.y, 2)
              // On the blocked task's bottom, pointing up into it: every
              // blockedBy arrow points upward, from the blocker below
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

      it('point from the blocker to the blocked task, and none is on related edges, in every direction', () => {
        expectArrowheads(lookup, ['a', 'b', 'c', 'd', 'e', 'r2', 'x'])
      })

      it('keep the rule for a task in both lists of another and a task listing itself', () => {
        expectArrowheads(
          {
            tasks: new Map(
              [
                task('s', { blockedBy: ['s', 't'], related: ['t', 's'] }),
                task('t', { related: ['s'] }),
              ].map((task) => [task.task.id, task])
            ),
            unreadable: new Set(),
          },
          ['s', 't']
        )
      })
    })
  })
})

describe('LINK_KIND_STYLES', () => {
  it('puts the blockedBy arrowhead at the listing (blocked) task’s end, and none on related', () => {
    expect(LINK_KIND_STYLES.blockedBy.arrow).toBe('start')
    expect(LINK_KIND_STYLES.related.arrow).toBe('none')
  })
})

describe('changedLinkSettings', () => {
  it('counts the settings that differ from the start', () => {
    expect(changedLinkSettings(DEFAULT_LINK_SETTINGS)).toBe(0)
    expect(changedLinkSettings(settings('listed', 'all', 'off'))).toBe(1)
    expect(changedLinkSettings(settings('listed', 'all', 'all'))).toBe(1)
    expect(changedLinkSettings(settings('both', 'all', '1'))).toBe(1)
    expect(changedLinkSettings(settings('listing', '2', '1'))).toBe(2)
    expect(changedLinkSettings(settings('both', 'off', 'all'))).toBe(3)
    expect(changedLinkSettings(settings('listed', 'all', '1', false))).toBe(1)
    expect(changedLinkSettings(settings('both', 'off', 'all', false))).toBe(4)
    expect(changedLinkSettings(settings('both', 'all', '1', true, false))).toBe(
      2
    )
    // Counted with every direction, though it only matters both ways
    expect(
      changedLinkSettings(settings('listed', 'all', '1', true, false))
    ).toBe(1)
    expect(
      changedLinkSettings(settings('both', 'off', 'all', false, false))
    ).toBe(5)
  })

  it('is 0 only for the start', () => {
    const unchanged = EVERY_SETTING.filter(
      (choice) => changedLinkSettings(choice) === 0
    )
    expect(unchanged).toEqual([DEFAULT_LINK_SETTINGS])
  })
})

describe('describeLinkSettings', () => {
  it('names the direction, each kind’s depth and both rules', () => {
    expect(describeLinkSettings(DEFAULT_LINK_SETTINGS)).toBe(
      'What each task lists; Blocked by: All; Related: 1; Consecutive links of one kind; Keep each path’s direction'
    )
    expect(
      describeLinkSettings(settings('listing', 'off', '3', false, false))
    ).toBe(
      'Tasks that list it; Blocked by: Off; Related: 3; Links of any kind along a path; Paths may change direction'
    )
  })
})

describe('keepsDirection', () => {
  it('matters only when links are followed both ways', () => {
    expect(DIRECTIONS.map(({ value }) => keepsDirection(value))).toEqual([
      false,
      false,
      true,
    ])
  })
})
