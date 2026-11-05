import { describe, expect, it } from 'vitest'
import type { TaskDto } from '@monorepo/server/src/messages'
import {
  changedLinkSettings,
  DEFAULT_LINK_SETTINGS,
  DEPTHS,
  describeLinkSettings,
  DIRECTIONS,
  graphRules,
} from '@monorepo/web/src/graphLinks'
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
  related: DepthChoice
): GraphLinkSettings => ({ direction, depth: { blockedBy, related } })

// Every combination the panel can set
const EVERY_SETTING: readonly GraphLinkSettings[] = DIRECTIONS.flatMap(
  ({ value: direction }) =>
    DEPTHS.flatMap(({ value: blockedBy }) =>
      DEPTHS.map(({ value: related }) =>
        settings(direction, blockedBy, related)
      )
    )
)

describe('graphRules', () => {
  it('starts with the default rules: listed, Blocked by all the way, Related one step', () => {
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
    })
    expect(graphRules(settings('listing', '3', 'all'))).toEqual({
      direction: 'listing',
      depth: { blockedBy: 3, related: Infinity },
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

    // Each node's layer, by brute force: the shortest path from the root
    // where a step along a link of a kind is taken only from a layer above
    // that kind's depth, in the directions the rules follow
    function expectedLayers(
      root: string,
      rules: GraphRules
    ): Map<string, number> {
      const steps = (id: string, kind: LinkKind): string[] => {
        const listed =
          rules.direction === 'listing'
            ? []
            : (lookup.tasks.get(id)?.content[kind] ?? [])
        const listing =
          rules.direction === 'listed'
            ? []
            : tasks
                .filter((other) => other.content[kind].includes(id))
                .map((other) => other.task.id)
        return [...listed, ...listing]
      }
      const layers = new Map([[root, 0]])
      for (let layer = 0; ; layer++) {
        const reached = [...layers]
          .filter(([, at]) => at === layer)
          .flatMap(([id]) =>
            LINK_KINDS.filter((kind) => layer < rules.depth[kind]).flatMap(
              (kind) => steps(id, kind)
            )
          )
          .filter((id) => !layers.has(id))
        if (reached.length === 0) return layers
        for (const id of reached) layers.set(id, layer + 1)
      }
    }

    it('gives every combination of settings the graph its rules describe', () => {
      for (const choice of EVERY_SETTING) {
        const rules = graphRules(choice)
        for (const root of ['a', 'c', 'e']) {
          const graph = traverseGraph(root, lookup, rules)
          const layers = new Map(
            graph?.nodes.map((node) => [node.id, node.layer])
          )
          expect(layers, `${root} ${JSON.stringify(choice)}`).toEqual(
            expectedLayers(root, rules)
          )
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
  })

  it('is 0 only for the start', () => {
    const unchanged = EVERY_SETTING.filter(
      (choice) => changedLinkSettings(choice) === 0
    )
    expect(unchanged).toEqual([DEFAULT_LINK_SETTINGS])
  })
})

describe('describeLinkSettings', () => {
  it('names the direction and each kind’s depth', () => {
    expect(describeLinkSettings(DEFAULT_LINK_SETTINGS)).toBe(
      'What each task lists; Blocked by: All; Related: 1'
    )
    expect(describeLinkSettings(settings('listing', 'off', '3'))).toBe(
      'Tasks that list it; Blocked by: Off; Related: 3'
    )
  })
})
