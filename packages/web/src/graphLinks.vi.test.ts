import { describe, expect, it } from 'vitest'
import type { TaskDto } from '@monorepo/server/src/messages'
import {
  changedLinkSettings,
  DEFAULT_LINK_SETTINGS,
  DEPTHS,
  describeLinkSettings,
  DIRECTIONS,
  graphRules,
  strengthHint,
} from '@monorepo/web/src/graphLinks'
import type {
  DepthChoice,
  GraphLinkSettings,
} from '@monorepo/web/src/graphLinks'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'
import {
  DEFAULT_GRAPH_RULES,
  LINK_KINDS,
  LINK_STRENGTH,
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
  noWeakerAfterStronger = true
): GraphLinkSettings => ({
  direction,
  depth: { blockedBy, related },
  noWeakerAfterStronger,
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
  it('starts with the default rules: listed, Blocked by all the way, Related one step, no weaker after stronger', () => {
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
      noWeakerAfterStronger: true,
    })
    expect(graphRules(settings('listing', '3', 'all', false))).toEqual({
      direction: 'listing',
      depth: { blockedBy: 3, related: Infinity },
      noWeakerAfterStronger: false,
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
    // the rule, never a weaker kind after a stronger one. Each node's layer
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
      const walk = (id: string, steps: number, last: number) => {
        if (steps === MAX_STEPS) return
        for (const kind of LINK_KINDS) {
          const strength = LINK_STRENGTH.indexOf(kind)
          if (steps >= rules.depth[kind]) continue
          if (rules.noWeakerAfterStronger && strength > last) continue
          for (const { to, edge } of links(id, kind)) {
            if (edges.get(edge) !== 'blockedBy') edges.set(edge, kind)
            layers.set(to, Math.min(layers.get(to) ?? Infinity, steps + 1))
            walk(to, steps + 1, strength)
          }
        }
      }
      walk(root, 0, LINK_STRENGTH.length - 1)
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
      // A blocks B, which blocks C; the arrows still point at the listed
      expect(traverseGraph('a', lookup, listing)?.edges).toEqual([
        { from: 'b', to: 'a', kind: 'blockedBy' },
        { from: 'r3', to: 'a', kind: 'blockedBy' },
        { from: 'c', to: 'b', kind: 'blockedBy' },
      ])
    })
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
  it('names the direction, each kind’s depth and the strength rule', () => {
    expect(describeLinkSettings(DEFAULT_LINK_SETTINGS)).toBe(
      'What each task lists; Blocked by: All; Related: 1; Only equal or stronger links along a path'
    )
    expect(describeLinkSettings(settings('listing', 'off', '3', false))).toBe(
      'Tasks that list it; Blocked by: Off; Related: 3; Any links along a path'
    )
  })
})

describe('strengthHint', () => {
  it('says the kinds’ strength order', () => {
    expect(strengthHint()).toBe(
      'Blocked by is stronger than Related: after a Blocked by link, a path doesn’t go on through weaker ones.'
    )
  })
})
