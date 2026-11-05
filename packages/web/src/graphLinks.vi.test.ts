import { describe, expect, it } from 'vitest'
import type { TaskDto } from '@monorepo/server/src/messages'
import {
  changedLinkSettings,
  DEFAULT_LINK_SETTINGS,
  DEPTHS,
  describeLinkSettings,
  DIRECTIONS,
  graphRules,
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

const settings = (
  direction: GraphLinkSettings['direction'],
  blockedBy: DepthChoice,
  related: DepthChoice,
  consecutive = true
): GraphLinkSettings => ({
  direction,
  depth: { blockedBy, related },
  consecutive,
})

// Every combination the panel can set
const EVERY_SETTING: readonly GraphLinkSettings[] = [true, false].flatMap(
  (rule) =>
    DIRECTIONS.flatMap(({ value: direction }) =>
      DEPTHS.flatMap(({ value: blockedBy }) =>
        DEPTHS.map(({ value: related }) =>
          settings(direction, blockedBy, related, rule)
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
    })
    expect(graphRules(settings('listing', '3', 'all', false))).toEqual({
      direction: 'listing',
      depth: { blockedBy: 3, related: Infinity },
      consecutive: false,
    })
  })

  describe('in the traversal', () => {
    // C blocked by B, B by A; a chain of related tasks from A; a task
    // related to C; a cycle through D and E
    const tasks = [
      task('a', { related: ['r1'] }),
      task('b', { blockedBy: ['a'] }),
      task('c', { blockedBy: ['b'], related: ['d'] }),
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
    // of a kind is taken only as one of the first `depth` steps and, with
    // `consecutive`, only if it's the walk's first link's kind. Each node's layer
    // is its shortest walk; the edges are every link a walk takes (one per
    // pair, `blockedBy` when both kinds join it).
    function expectedGraph(
      root: string,
      rules: GraphRules
    ): { layers: Map<string, number>; edges: string[] } {
      const links = (id: string, kind: LinkKind) => [
        ...(rules.direction === 'listing'
          ? []
          : (lookup.tasks.get(id)?.content[kind] ?? []).map((to) => ({
              to,
              edge: `${id}>${to}`,
            }))),
        ...(rules.direction === 'listed'
          ? []
          : tasks
              .filter((other) => other.content[kind].includes(id))
              .map((other) => ({
                to: other.task.id,
                edge: `${other.task.id}>${id}`,
              }))),
      ]
      const layers = new Map([[root, 0]])
      const edges = new Map<string, LinkKind>()
      const walk = (id: string, steps: number, first: LinkKind | undefined) => {
        if (steps === MAX_STEPS) return
        for (const kind of LINK_KINDS) {
          if (steps >= rules.depth[kind]) continue
          if (rules.consecutive && first !== undefined && kind !== first) {
            continue
          }
          for (const { to, edge } of links(id, kind)) {
            if (edges.get(edge) !== 'blockedBy') edges.set(edge, kind)
            layers.set(to, Math.min(layers.get(to) ?? Infinity, steps + 1))
            walk(to, steps + 1, first ?? kind)
          }
        }
      }
      walk(root, 0, undefined)
      return {
        layers,
        edges: [...edges].map(([edge, kind]) => `${edge} ${kind}`).sort(),
      }
    }

    it('gives every combination of settings the graph its rules describe', () => {
      for (const choice of EVERY_SETTING) {
        const rules = graphRules(choice)
        for (const root of ['a', 'c', 'e']) {
          const graph = traverseGraph(root, lookup, rules)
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
        }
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

      // From each root, in every direction, with every link followed:
      // each blockedBy edge's arrowhead has its tip where the route meets
      // the blocked task (the edge's `from`, which lists the blocker), on
      // that task's border, and no related edge has one
      function expectArrowheads(lookup: GraphLookup, roots: string[]) {
        for (const { value: direction } of DIRECTIONS) {
          for (const root of roots) {
            const graph = traverseGraph(
              root,
              lookup,
              graphRules(settings(direction, 'all', 'all', false))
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
              const onBlockedBorder =
                (Math.abs(tip.y - blocked.y) < 0.01 ||
                  Math.abs(tip.y - (blocked.y + blocked.height)) < 0.01) &&
                tip.x >= blocked.x - 0.01 &&
                tip.x <= blocked.x + blocked.width + 0.01
              expect(onBlockedBorder, message).toBe(true)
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
  })

  it('is 0 only for the start', () => {
    const unchanged = EVERY_SETTING.filter(
      (choice) => changedLinkSettings(choice) === 0
    )
    expect(unchanged).toEqual([DEFAULT_LINK_SETTINGS])
  })
})

describe('describeLinkSettings', () => {
  it('names the direction, each kind’s depth and consecutive links', () => {
    expect(describeLinkSettings(DEFAULT_LINK_SETTINGS)).toBe(
      'What each task lists; Blocked by: All; Related: 1; Consecutive links of one kind'
    )
    expect(describeLinkSettings(settings('listing', 'off', '3', false))).toBe(
      'Tasks that list it; Blocked by: Off; Related: 3; Links of any kind along a path'
    )
  })
})
