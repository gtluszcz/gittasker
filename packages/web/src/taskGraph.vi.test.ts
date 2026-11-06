import { describe, expect, it } from 'vitest'
import type { TaskDto } from '@monorepo/server/src/messages'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'
import {
  betterRow,
  DEFAULT_GRAPH_RULES,
  isInGraph,
  noGraphReason,
  reachGraph,
  traverseGraph,
} from '@monorepo/web/src/taskGraph'
import type {
  GraphLookup,
  GraphRules,
  TaskGraph,
} from '@monorepo/web/src/taskGraph'

// The Graph view's traversal: from a root, the tasks it lists, layer by
// layer, each once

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

function lookupOf(
  tasks: ParsedProjectTask[],
  unreadable: string[] = []
): GraphLookup {
  return {
    tasks: new Map(tasks.map((task) => [task.task.id, task])),
    unreadable: new Set(unreadable),
  }
}

// The nodes as `id@layer` (with the kind for placeholders), in order
function nodesOf(graph: TaskGraph | undefined): string[] {
  return (graph?.nodes ?? []).map(
    (node) =>
      `${node.id}@${String(node.layer)}${node.kind === 'task' ? '' : ` ${node.kind}`}`
  )
}

// The edges as `from>to kind`, in order
function edgesOf(graph: TaskGraph | undefined): string[] {
  return (graph?.edges ?? []).map(
    (edge) => `${edge.from}>${edge.to} ${edge.kind}`
  )
}

// Both kinds followed all the way, in any order, paths free to turn: most
// tests follow every link
const ALL_THE_WAY: GraphRules = {
  direction: 'listed',
  depth: { blockedBy: Infinity, related: Infinity },
  consecutive: false,
  keepDirection: false,
}

function traverse(
  rootId: string,
  lookup: GraphLookup,
  rules: GraphRules = ALL_THE_WAY
): TaskGraph | undefined {
  return traverseGraph(rootId, lookup, rules)
}

describe('traverseGraph', () => {
  it('follows a chain down to the leaves, one layer each', () => {
    const graph = traverse(
      'c',
      lookupOf([
        task('a'),
        task('b', { blockedBy: ['a'] }),
        task('c', { blockedBy: ['b'] }),
      ])
    )
    expect(nodesOf(graph)).toEqual(['c@0', 'b@1', 'a@2'])
    expect(edgesOf(graph)).toEqual(['c>b blockedBy', 'b>a blockedBy'])
  })

  it('follows what a task lists, not the tasks that list it', () => {
    const lookup = lookupOf([
      task('a'),
      task('b', { blockedBy: ['a'] }),
      task('c', { related: ['b'] }),
    ])
    expect(nodesOf(traverse('b', lookup))).toEqual(['b@0', 'a@1'])
  })

  it('follows both kinds, blockedBy first, each in its list order', () => {
    const graph = traverse(
      'root',
      lookupOf([
        task('root', { blockedBy: ['b2', 'b1'], related: ['r1'] }),
        task('b1'),
        task('b2', { related: ['deep'] }),
        task('r1'),
        task('deep'),
      ])
    )
    expect(nodesOf(graph)).toEqual(['root@0', 'b2@1', 'b1@1', 'r1@1', 'deep@2'])
    expect(edgesOf(graph)).toEqual([
      'root>b2 blockedBy',
      'root>b1 blockedBy',
      'root>r1 related',
      'b2>deep related',
    ])
  })

  it('shows a shared dependency once, below every task it blocks, with every edge to it', () => {
    // root → a → shared, root → b → c → shared
    const lookup = lookupOf([
      task('root', { blockedBy: ['a', 'b'] }),
      task('a', { blockedBy: ['shared'] }),
      task('b', { blockedBy: ['c'] }),
      task('c', { blockedBy: ['shared'] }),
      task('shared'),
    ])
    const graph = traverse('root', lookup)
    expect(nodesOf(graph)).toEqual(['root@0', 'a@1', 'b@1', 'shared@3', 'c@2'])
    // Reached by its shortest path, it's in the shallowest layer
    expect(nodesOf(reachGraph('root', lookup, ALL_THE_WAY))).toEqual([
      'root@0',
      'a@1',
      'b@1',
      'shared@2',
      'c@2',
    ])
    expect(edgesOf(graph)).toEqual([
      'root>a blockedBy',
      'root>b blockedBy',
      'a>shared blockedBy',
      'b>c blockedBy',
      'c>shared blockedBy',
    ])
  })

  it('puts a task reached at two depths in the shallower layer', () => {
    // root lists a and b, and a lists b too: b is in layer 1, and a → b is
    // an edge within the layer
    const graph = traverse(
      'root',
      lookupOf([
        task('root', { related: ['a', 'b'] }),
        task('a', { related: ['b'] }),
        task('b'),
      ])
    )
    expect(nodesOf(graph)).toEqual(['root@0', 'a@1', 'b@1'])
    expect(edgesOf(graph)).toContain('a>b related')
  })

  it('stops at a cycle, still drawing the edge back', () => {
    const graph = traverse(
      'a',
      lookupOf([
        task('a', { blockedBy: ['b'] }),
        task('b', { blockedBy: ['c'] }),
        task('c', { related: ['a'] }),
      ])
    )
    expect(nodesOf(graph)).toEqual(['a@0', 'b@1', 'c@2'])
    expect(edgesOf(graph)).toEqual([
      'a>b blockedBy',
      'b>c blockedBy',
      'c>a related',
    ])
  })

  it('draws a task that lists itself as an edge to itself', () => {
    const graph = traverse('a', lookupOf([task('a', { related: ['a'] })]))
    expect(nodesOf(graph)).toEqual(['a@0'])
    expect(edgesOf(graph)).toEqual(['a>a related'])
  })

  it('makes a task listed in both lists of another one blockedBy edge', () => {
    const graph = traverse(
      'a',
      lookupOf([task('a', { related: ['b'], blockedBy: ['b'] }), task('b')])
    )
    expect(edgesOf(graph)).toEqual(['a>b blockedBy'])
  })

  it('shows ids with no task, or an unreadable file, as placeholders it does not follow', () => {
    const graph = traverse(
      'a',
      lookupOf(
        [
          task('a', { blockedBy: ['gone', 'broken'] }),
          task('b', { related: ['gone'] }),
        ],
        ['broken']
      )
    )
    expect(nodesOf(graph)).toEqual([
      'a@0',
      'gone@1 unknown',
      'broken@1 unreadable',
    ])
    expect(edgesOf(graph)).toEqual(['a>gone blockedBy', 'a>broken blockedBy'])
  })

  it('shows a placeholder once, with an edge from each task listing it', () => {
    const graph = traverse(
      'a',
      lookupOf([
        task('a', { related: ['b', 'gone'] }),
        task('b', { related: ['gone'] }),
      ])
    )
    expect(nodesOf(graph)).toEqual(['a@0', 'b@1', 'gone@1 unknown'])
    expect(edgesOf(graph)).toEqual([
      'a>b related',
      'a>gone related',
      'b>gone related',
    ])
  })

  it('has no graph when the root is gone or unreadable', () => {
    const lookup = lookupOf([task('a')], ['broken'])
    expect(traverse('gone', lookup)).toBeUndefined()
    expect(traverse('broken', lookup)).toBeUndefined()
  })

  it('shows just the root when it lists nothing', () => {
    const graph = traverse('a', lookupOf([task('a')]))
    expect(nodesOf(graph)).toEqual(['a@0'])
    expect(edgesOf(graph)).toEqual([])
  })

  it("follows blockedBy all the way and related one step by default (the user's decision)", () => {
    const lookup = lookupOf([
      task('a', { blockedBy: ['b'], related: ['r'] }),
      task('b', { blockedBy: ['c'], related: ['rb'] }),
      task('c'),
      task('r', { related: ['rr'] }),
      task('rb'),
      task('rr'),
    ])
    expect(DEFAULT_GRAPH_RULES).toEqual({
      direction: 'listed',
      depth: { blockedBy: Infinity, related: 1 },
      consecutive: true,
      keepDirection: true,
    })
    expect(nodesOf(traverseGraph('a', lookup))).toEqual([
      'a@0',
      'b@1',
      'r@1',
      'c@2',
    ])
  })

  describe('rules', () => {
    const tasks = [
      task('a', { blockedBy: ['b'], related: ['r'] }),
      task('b', { blockedBy: ['c'], related: ['rb'] }),
      task('c'),
      task('r'),
      task('rb'),
      task('lister', { blockedBy: ['a'] }),
      task('relater', { related: ['b'] }),
    ]
    const lookup = lookupOf(tasks)

    it('follows each kind only as deep as its depth', () => {
      const graph = traverse('a', lookup, {
        ...ALL_THE_WAY,
        depth: { blockedBy: Infinity, related: 1 },
      })
      expect(nodesOf(graph)).toEqual(['a@0', 'b@1', 'r@1', 'c@2'])
      expect(edgesOf(graph)).not.toContain('b>rb related')
    })

    it('leaves a kind out at depth 0', () => {
      const graph = traverse('a', lookup, {
        ...ALL_THE_WAY,
        depth: { blockedBy: 0, related: Infinity },
      })
      expect(nodesOf(graph)).toEqual(['a@0', 'r@1'])
    })

    it('follows the tasks that list a task, above it, edges still pointing to the listed one', () => {
      const graph = traverse('b', lookup, {
        ...ALL_THE_WAY,
        direction: 'listing',
      })
      expect(nodesOf(graph)).toEqual(['b@0', 'a@-1', 'relater@-1', 'lister@-2'])
      expect(edgesOf(graph)).toEqual([
        'a>b blockedBy',
        'relater>b related',
        'lister>a blockedBy',
      ])
    })

    it('follows links both ways, what it lists below and what lists it above', () => {
      // Paths free to turn: A lists B (the root) and R, so R, down from
      // A, is in the root's row
      const graph = traverse('b', lookup, {
        ...ALL_THE_WAY,
        direction: 'both',
      })
      expect(nodesOf(graph)).toEqual([
        'b@0',
        'c@1',
        'a@-1',
        'rb@1',
        'relater@-1',
        'lister@-2',
        'r@0',
      ])
      expect(edgesOf(graph)).toEqual([
        'b>c blockedBy',
        'a>b blockedBy',
        'b>rb related',
        'relater>b related',
        'lister>a blockedBy',
        'a>r related',
      ])
    })
  })

  describe('consecutive links of one kind', () => {
    const rule: GraphRules = { ...ALL_THE_WAY, consecutive: true }

    it('doesn’t follow a related link after a blockedBy one', () => {
      // root, blocked by X, X related to Y: Y is hidden
      const lookup = lookupOf([
        task('root', { blockedBy: ['x'] }),
        task('x', { blockedBy: ['z'], related: ['y'] }),
        task('y'),
        task('z'),
      ])
      expect(nodesOf(traverse('root', lookup, rule))).toEqual([
        'root@0',
        'x@1',
        'z@2',
      ])
      expect(nodesOf(traverse('root', lookup))).toEqual([
        'root@0',
        'x@1',
        'z@2',
        'y@2',
      ])
    })

    it('doesn’t follow a blockedBy link after a related one', () => {
      // root, related to B, B blocked by C: C is hidden
      const lookup = lookupOf([
        task('root', { related: ['b'] }),
        task('b', { blockedBy: ['c'], related: ['d'] }),
        task('c'),
        task('d'),
      ])
      expect(nodesOf(traverse('root', lookup, rule))).toEqual([
        'root@0',
        'b@1',
        'd@2',
      ])
      expect(nodesOf(traverse('root', lookup))).toContain('c@2')
    })

    it('follows both kinds from the root', () => {
      const lookup = lookupOf([
        task('root', { blockedBy: ['b'], related: ['r'] }),
        task('b'),
        task('r'),
      ])
      expect(nodesOf(traverse('root', lookup, rule))).toEqual([
        'root@0',
        'b@1',
        'r@1',
      ])
    })

    it('counts depth from the root, whatever the rule (the user’s example)', () => {
      // Blocked by 1, Related 1; A related to B, B blocked by C: A and B
      const lookup = lookupOf([
        task('a', { related: ['b'] }),
        task('b', { blockedBy: ['c'] }),
        task('c'),
      ])
      for (const consecutive of [true, false]) {
        const graph = traverse('a', lookup, {
          direction: 'listed',
          depth: { blockedBy: 1, related: 1 },
          consecutive,
          keepDirection: true,
        })
        expect(nodesOf(graph)).toEqual(['a@0', 'b@1'])
      }
    })

    it('goes on along each kind from a task paths of both kinds reach', () => {
      // T is blocked by the root (layer 1, where it's shown), and also
      // reached by related links through R (2 steps): it goes on along
      // its blockedBy links from the first path and its related links
      // from the second, each from that path's own length
      const lookup = lookupOf([
        task('root', { blockedBy: ['t'], related: ['r'] }),
        task('r', { related: ['t'] }),
        task('t', { blockedBy: ['b'], related: ['u'] }),
        task('b'),
        task('u'),
      ])
      const graph = traverse('root', lookup, rule)
      expect(nodesOf(graph)).toEqual(['root@0', 't@1', 'r@1', 'b@2', 'u@3'])
      expect(edgesOf(graph)).toEqual([
        'root>t blockedBy',
        'root>r related',
        't>b blockedBy',
        'r>t related',
        't>u related',
      ])
      // Related 2 stops the related path at T: U is 3 steps away
      const related2 = traverse('root', lookup, {
        ...rule,
        depth: { blockedBy: Infinity, related: 2 },
      })
      expect(nodesOf(related2)).toEqual(['root@0', 't@1', 'r@1', 'b@2'])
      // With only the blockedBy path, U is hidden
      const blockedOnly = lookupOf([
        task('root', { blockedBy: ['t'] }),
        task('t', { related: ['u'] }),
        task('u'),
      ])
      expect(nodesOf(traverse('root', blockedOnly, rule))).toEqual([
        'root@0',
        't@1',
      ])
    })

    it('doesn’t draw a link the rule doesn’t follow, even between shown tasks', () => {
      const lookup = lookupOf([
        task('root', { blockedBy: ['x'], related: ['y'] }),
        task('x', { related: ['y'] }),
        task('y'),
      ])
      expect(edgesOf(traverse('root', lookup, rule))).toEqual([
        'root>x blockedBy',
        'root>y related',
      ])
      expect(edgesOf(traverse('root', lookup))).toContain('x>y related')
    })

    it('applies to the tasks that list a task, and to both ways', () => {
      // B is blocked by the root, and R is related to B: from the root,
      // following the tasks that list it reaches B, then not R; S is
      // related to the root, and C blocked by S: not C either
      const lookup = lookupOf([
        task('root'),
        task('b', { blockedBy: ['root'] }),
        task('r', { related: ['b'] }),
        task('s', { related: ['root'] }),
        task('c', { blockedBy: ['s'] }),
      ])
      for (const direction of ['listing', 'both'] as const) {
        const graph = traverse('root', lookup, { ...rule, direction })
        expect(nodesOf(graph)).toEqual(['root@0', 'b@-1', 's@-1'])
        const all = nodesOf(
          traverse('root', lookup, { ...ALL_THE_WAY, direction })
        )
        expect(all).toContain('r@-2')
        expect(all).toContain('c@-2')
      }
    })
  })

  describe('cancelled tasks', () => {
    const cancelled = (
      id: string,
      links: { blockedBy?: string[]; related?: string[] } = {}
    ) => task(id, { ...links, status: 'cancelled' })
    const BOTH_WAYS: GraphRules = { ...ALL_THE_WAY, direction: 'both' }

    it('shows no node, line or placeholder for a listed cancelled task', () => {
      const graph = traverse(
        'a',
        lookupOf([
          task('a', { blockedBy: ['x', 'b'], related: ['x'] }),
          task('b'),
          cancelled('x'),
        ])
      )
      expect(nodesOf(graph)).toEqual(['a@0', 'b@1'])
      expect(edgesOf(graph)).toEqual(['a>b blockedBy'])
    })

    it('shows just the root when it lists only cancelled tasks', () => {
      const graph = traverse(
        'a',
        lookupOf([task('a', { related: ['x'] }), cancelled('x')])
      )
      expect(nodesOf(graph)).toEqual(['a@0'])
      expect(edgesOf(graph)).toEqual([])
    })

    it('follows nothing through a cancelled task', () => {
      const lookup = lookupOf([
        task('a', { blockedBy: ['x'] }),
        cancelled('x', { blockedBy: ['b'], related: ['gone', 'broken'] }),
        task('b'),
      ])
      expect(nodesOf(traverse('a', lookup))).toEqual(['a@0'])
      expect(nodesOf(traverse('a', lookup, BOTH_WAYS))).toEqual(['a@0'])
      // Up from B, likewise
      expect(nodesOf(traverse('b', lookup, BOTH_WAYS))).toEqual(['b@0'])
    })

    it('leaves out a cancelled task that lists a shown one', () => {
      const lookup = lookupOf([
        task('a'),
        task('b', { blockedBy: ['a'] }),
        cancelled('x', { blockedBy: ['a'], related: ['a'] }),
      ])
      for (const direction of ['listing', 'both'] as const) {
        const graph = traverse('a', lookup, { ...ALL_THE_WAY, direction })
        expect(nodesOf(graph)).toEqual(['a@0', 'b@-1'])
        expect(edgesOf(graph)).toEqual(['b>a blockedBy'])
      }
    })

    it('still shows a task with another way to it', () => {
      const graph = traverse(
        'a',
        lookupOf([
          task('a', { blockedBy: ['x', 'b'] }),
          cancelled('x', { blockedBy: ['c'] }),
          task('b', { blockedBy: ['c'] }),
          task('c'),
        ])
      )
      expect(nodesOf(graph)).toEqual(['a@0', 'b@1', 'c@2'])
      expect(edgesOf(graph)).toEqual(['a>b blockedBy', 'b>c blockedBy'])
    })

    it('breaks a cycle through a cancelled task', () => {
      const lookup = lookupOf([
        task('a', { blockedBy: ['b'] }),
        task('b', { blockedBy: ['x'] }),
        cancelled('x', { blockedBy: ['a'] }),
      ])
      const graph = traverse('a', lookup, BOTH_WAYS)
      expect(nodesOf(graph)).toEqual(['a@0', 'b@1'])
      expect(edgesOf(graph)).toEqual(['a>b blockedBy'])
    })

    it('keeps the placeholders of ids with no task and unreadable files', () => {
      const graph = traverse(
        'a',
        lookupOf(
          [task('a', { related: ['x', 'gone', 'broken'] }), cancelled('x')],
          ['broken']
        )
      )
      expect(nodesOf(graph)).toEqual([
        'a@0',
        'gone@1 unknown',
        'broken@1 unreadable',
      ])
    })

    it('has no graph from a cancelled root', () => {
      const lookup = lookupOf([cancelled('x', { blockedBy: ['a'] }), task('a')])
      expect(traverse('x', lookup)).toBeUndefined()
      expect(traverse('x', lookup, BOTH_WAYS)).toBeUndefined()
    })

    it('follows the status: a task leaves when cancelled, and comes back', () => {
      const tasks = (status: 'cancelled' | 'to_do') =>
        lookupOf([
          task('a', { blockedBy: ['b'] }),
          task('b', { status, blockedBy: ['c'] }),
          task('c'),
        ])
      expect(nodesOf(traverse('a', tasks('cancelled')))).toEqual(['a@0'])
      expect(nodesOf(traverse('a', tasks('to_do')))).toEqual([
        'a@0',
        'b@1',
        'c@2',
      ])
    })
  })

  describe('placement above and below the root', () => {
    // A chain: top lists mid, mid lists root, root lists low, low lists
    // bottom; and a sibling, which lists low too
    const lookup = lookupOf([
      task('top', { blockedBy: ['mid'] }),
      task('mid', { blockedBy: ['root'] }),
      task('root', { blockedBy: ['low'] }),
      task('low', { blockedBy: ['bottom'] }),
      task('bottom'),
      task('sibling', { blockedBy: ['low'] }),
    ])
    const free: GraphRules = { ...ALL_THE_WAY, keepDirection: false }
    const keep: GraphRules = { ...ALL_THE_WAY, keepDirection: true }

    it('puts what the root lists below it, the root at the top', () => {
      for (const rules of [free, keep]) {
        expect(nodesOf(traverse('root', lookup, rules))).toEqual([
          'root@0',
          'low@1',
          'bottom@2',
        ])
      }
    })

    it('puts the tasks that list the root above it, the root at the bottom', () => {
      for (const rules of [free, keep]) {
        expect(
          nodesOf(traverse('root', lookup, { ...rules, direction: 'listing' }))
        ).toEqual(['root@0', 'mid@-1', 'top@-2'])
      }
    })

    it('puts the root in the middle both ways, keeping each path’s direction', () => {
      const graph = traverse('root', lookup, { ...keep, direction: 'both' })
      // The sibling is reached only by going down to low, then up
      expect(nodesOf(graph)).toEqual([
        'root@0',
        'low@1',
        'mid@-1',
        'bottom@2',
        'top@-2',
      ])
      // The link the rule doesn't follow isn't drawn
      expect(edgesOf(graph)).not.toContain('sibling>low blockedBy')
    })

    it('lets a path turn without the rule, placing tasks by its steps', () => {
      const graph = traverse('root', lookup, { ...free, direction: 'both' })
      // Down to low, then up to the sibling: the root's row
      expect(nodesOf(graph)).toEqual([
        'root@0',
        'low@1',
        'mid@-1',
        'bottom@2',
        'sibling@0',
        'top@-2',
      ])
      expect(edgesOf(graph)).toContain('sibling>low blockedBy')
    })

    it('counts depth in steps from the root, up or down', () => {
      const graph = traverse('root', lookup, {
        ...keep,
        direction: 'both',
        depth: { blockedBy: 1, related: 1 },
      })
      expect(nodesOf(graph)).toEqual(['root@0', 'low@1', 'mid@-1'])
    })

    it('puts a task as near both ways below the root (ties go below)', () => {
      // The root and A list each other: A is one step down and one up
      const cycle = lookupOf([
        task('root', { blockedBy: ['a'] }),
        task('a', { blockedBy: ['root'] }),
      ])
      for (const rules of [free, keep]) {
        const graph = traverse('root', cycle, { ...rules, direction: 'both' })
        expect(nodesOf(graph)).toEqual(['root@0', 'a@1'])
        expect(edgesOf(graph)).toEqual(['root>a blockedBy', 'a>root blockedBy'])
      }
    })

    it('puts a task by its shortest path, ties going below, then to the root’s row', () => {
      // Root lists A and is listed by P. T is listed by A (2 down) and
      // lists P (2 up): below. U lists A (down, then up: the root's row)
      // and lists P (2 up): the root's row.
      const lookup = lookupOf([
        task('root', { blockedBy: ['a'] }),
        task('a', { blockedBy: ['t'] }),
        task('p', { blockedBy: ['root'] }),
        task('t', { blockedBy: ['p'] }),
        task('u', { blockedBy: ['a', 'p'] }),
      ])
      const graph = reachGraph('root', lookup, { ...free, direction: 'both' })
      expect(nodesOf(graph)).toContain('t@2')
      expect(nodesOf(graph)).toContain('u@0')
      // Keeping each path's direction, U is only reached going up
      const kept = reachGraph('root', lookup, { ...keep, direction: 'both' })
      expect(nodesOf(kept)).toContain('t@2')
      expect(nodesOf(kept)).toContain('u@-2')
      // U is blocked by P, so it can't stay beside the root, over P
      expect(
        nodesOf(traverse('root', lookup, { ...free, direction: 'both' }))
      ).toContain('u@-2')
    })

    it('never moves the root, even when a path comes back to it', () => {
      const cycle = lookupOf([
        task('root', { blockedBy: ['a'] }),
        task('a', { blockedBy: ['b'] }),
        task('b', { blockedBy: ['root'] }),
      ])
      for (const direction of ['listed', 'listing', 'both'] as const) {
        const graph = traverse('root', cycle, { ...free, direction })
        expect(graph?.nodes[0]).toMatchObject({ id: 'root', layer: 0 })
      }
    })
  })
})

describe('isInGraph', () => {
  it('leaves out only cancelled tasks', () => {
    const shown = (['backlog', 'to_do', 'in_progress', 'finished'] as const)
      .map((status) => task('a', { status }))
      .every(isInGraph)
    expect(shown).toBe(true)
    expect(isInGraph(task('a', { status: 'cancelled' }))).toBe(false)
  })
})

describe('noGraphReason', () => {
  const { tasks } = lookupOf(
    [task('a'), task('x', { status: 'cancelled' })],
    ['broken']
  )

  it('tells no root, a gone root and a cancelled root apart', () => {
    expect(noGraphReason(undefined, tasks)).toBe('no-root')
    expect(noGraphReason('gone', tasks)).toBe('gone')
    expect(noGraphReason('broken', tasks)).toBe('gone')
    expect(noGraphReason('x', tasks)).toBe('cancelled')
  })
})

describe('betterRow', () => {
  it('prefers below the root, then its row, then above, then nearer', () => {
    expect(betterRow(1, 0)).toBe(true)
    expect(betterRow(3, -1)).toBe(true)
    expect(betterRow(0, -1)).toBe(true)
    expect(betterRow(1, 3)).toBe(true)
    expect(betterRow(-1, -2)).toBe(true)
    expect(betterRow(0, 2)).toBe(false)
    expect(betterRow(-1, 0)).toBe(false)
    expect(betterRow(2, 2)).toBe(false)
  })
})
