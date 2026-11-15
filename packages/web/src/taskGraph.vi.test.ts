import { describe, expect, it } from 'vitest'
import type { TaskDto } from '@monorepo/server/src/messages'
import { layoutGraph } from '@monorepo/web/src/graphLayout'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'
import {
  clearedOnTop,
  DEFAULT_GRAPH_RULES,
  isEdgeCleared,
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

// The Graph view's traversal: from a root, what it waits for below it and
// what waits for it above it, row by row, each once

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

// The edges as `from>to`, in order
function edgesOf(graph: TaskGraph | undefined): string[] {
  return (graph?.edges ?? []).map((edge) => `${edge.from}>${edge.to}`)
}

const UP: GraphRules = { down: 0, up: Infinity }
const BOTH_WAYS: GraphRules = { down: Infinity, up: Infinity }

function traverse(
  rootId: string,
  lookup: GraphLookup,
  rules: GraphRules = DEFAULT_GRAPH_RULES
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
    expect(edgesOf(graph)).toEqual(['c>b', 'b>a'])
  })

  it('follows what blocks a task, not what it blocks, at the start', () => {
    const lookup = lookupOf([
      task('a'),
      task('b', { blockedBy: ['a'] }),
      task('c', { blockedBy: ['b'] }),
    ])
    expect(nodesOf(traverse('b', lookup))).toEqual(['b@0', 'a@1'])
  })

  it('follows a task’s blockers in their list order', () => {
    const graph = traverse(
      'root',
      lookupOf([
        task('root', { blockedBy: ['b2', 'b1'] }),
        task('b1'),
        task('b2', { blockedBy: ['deep'] }),
        task('deep'),
      ])
    )
    expect(nodesOf(graph)).toEqual(['root@0', 'b2@1', 'b1@1', 'deep@2'])
    expect(edgesOf(graph)).toEqual(['root>b2', 'root>b1', 'b2>deep'])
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
    expect(nodesOf(reachGraph('root', lookup, DEFAULT_GRAPH_RULES))).toEqual([
      'root@0',
      'a@1',
      'b@1',
      'shared@2',
      'c@2',
    ])
    expect(edgesOf(graph)).toEqual([
      'root>a',
      'root>b',
      'a>shared',
      'b>c',
      'c>shared',
    ])
  })

  it('stops at a cycle, still drawing the edge back', () => {
    const graph = traverse(
      'a',
      lookupOf([
        task('a', { blockedBy: ['b'] }),
        task('b', { blockedBy: ['c'] }),
        task('c', { blockedBy: ['a'] }),
      ])
    )
    expect(nodesOf(graph)).toEqual(['a@0', 'b@1', 'c@2'])
    expect(edgesOf(graph)).toEqual(['a>b', 'b>c', 'c>a'])
  })

  it('draws a task that lists itself as an edge to itself', () => {
    const graph = traverse('a', lookupOf([task('a', { blockedBy: ['a'] })]))
    expect(nodesOf(graph)).toEqual(['a@0'])
    expect(edgesOf(graph)).toEqual(['a>a'])
  })

  it('shows ids with no task, or an unreadable file, as placeholders it does not follow', () => {
    const graph = traverse(
      'a',
      lookupOf(
        [
          task('a', { blockedBy: ['gone', 'broken'] }),
          task('b', { blockedBy: ['gone'] }),
        ],
        ['broken']
      )
    )
    expect(nodesOf(graph)).toEqual([
      'a@0',
      'gone@1 unknown',
      'broken@1 unreadable',
    ])
    expect(edgesOf(graph)).toEqual(['a>gone', 'a>broken'])
  })

  it('shows a placeholder once, with an edge from each task listing it', () => {
    const graph = traverse(
      'a',
      lookupOf([
        task('a', { blockedBy: ['b', 'gone'] }),
        task('b', { blockedBy: ['gone'] }),
      ])
    )
    expect(nodesOf(graph)).toEqual(['a@0', 'b@1', 'gone@2 unknown'])
    expect(edgesOf(graph)).toEqual(['a>b', 'a>gone', 'b>gone'])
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

  it('starts with every blocker and nothing above the root', () => {
    expect(DEFAULT_GRAPH_RULES).toEqual({ down: Infinity, up: 0 })
    const lookup = lookupOf([
      task('a', { blockedBy: ['b'] }),
      task('b', { blockedBy: ['c'] }),
      task('c'),
      task('waits', { blockedBy: ['a'] }),
    ])
    expect(nodesOf(traverseGraph('a', lookup))).toEqual(['a@0', 'b@1', 'c@2'])
  })

  describe('related links', () => {
    // Every kind of related link a task can have, next to blocking links
    const lookup = lookupOf([
      task('root', { blockedBy: ['b'], related: ['r', 'b', 'gone', 'root'] }),
      task('b', { related: ['root', 'deep'] }),
      task('r', { blockedBy: ['deep'] }),
      task('deep'),
      task('relater', { related: ['root'] }),
    ])

    it('shows no related task and draws no related line', () => {
      const graph = traverse('root', lookup, BOTH_WAYS)
      expect(nodesOf(graph)).toEqual(['root@0', 'b@1'])
      expect(edgesOf(graph)).toEqual(['root>b'])
    })

    it('shows just the root when it only has related tasks', () => {
      const graph = traverse('relater', lookup, BOTH_WAYS)
      expect(nodesOf(graph)).toEqual(['relater@0'])
      expect(edgesOf(graph)).toEqual([])
    })
  })

  describe('depths', () => {
    // up2 waits for up1, up1 for the root, the root for down1 and so on
    const lookup = lookupOf([
      task('up2', { blockedBy: ['up1'] }),
      task('up1', { blockedBy: ['root'] }),
      task('root', { blockedBy: ['down1'] }),
      task('down1', { blockedBy: ['down2'] }),
      task('down2'),
    ])

    it('goes down as many steps as asked', () => {
      const down = (steps: number) =>
        nodesOf(traverse('root', lookup, { down: steps, up: 0 }))
      expect(down(0)).toEqual(['root@0'])
      expect(down(1)).toEqual(['root@0', 'down1@1'])
      expect(down(2)).toEqual(['root@0', 'down1@1', 'down2@2'])
      expect(down(Infinity)).toEqual(down(2))
    })

    it('goes up as many steps as asked, edges still pointing to the blocker', () => {
      const graph = (steps: number) =>
        traverse('root', lookup, { down: 0, up: steps })
      expect(nodesOf(graph(0))).toEqual(['root@0'])
      expect(nodesOf(graph(1))).toEqual(['root@0', 'up1@-1'])
      expect(nodesOf(graph(2))).toEqual(['root@0', 'up1@-1', 'up2@-2'])
      expect(nodesOf(graph(Infinity))).toEqual(nodesOf(graph(2)))
      expect(edgesOf(graph(2))).toEqual(['up1>root', 'up2>up1'])
    })

    it('sets each way on its own', () => {
      expect(nodesOf(traverse('root', lookup, { down: 2, up: 1 }))).toEqual([
        'root@0',
        'down1@1',
        'up1@-1',
        'down2@2',
      ])
    })

    it('shows the root alone with both off', () => {
      const graph = traverse('root', lookup, { down: 0, up: 0 })
      expect(nodesOf(graph)).toEqual(['root@0'])
      expect(edgesOf(graph)).toEqual([])
    })

    it('doesn’t draw a link past the depth, even between shown tasks', () => {
      const shared = lookupOf([
        task('root', { blockedBy: ['a', 'b'] }),
        task('a', { blockedBy: ['b'] }),
        task('b'),
      ])
      expect(edgesOf(traverse('root', shared, { down: 1, up: 0 }))).toEqual([
        'root>a',
        'root>b',
      ])
    })
  })

  describe('one way from the root', () => {
    // The root waits for low. Sibling waits for low too, and side blocks
    // sibling: neither blocks the root nor waits for it. Over is waited for
    // by top, which waits for the root.
    const lookup = lookupOf([
      task('top', { blockedBy: ['root', 'over'] }),
      task('over'),
      task('root', { blockedBy: ['low'] }),
      task('low'),
      task('sibling', { blockedBy: ['low', 'side'] }),
      task('side'),
    ])

    it('never turns: a task that neither blocks the root nor waits for it isn’t shown', () => {
      expect(nodesOf(traverse('root', lookup, BOTH_WAYS))).toEqual([
        'root@0',
        'low@1',
        'top@-1',
      ])
    })

    it('doesn’t draw a link it doesn’t follow', () => {
      const both = lookupOf([
        task('top', { blockedBy: ['root', 'low'] }),
        task('root', { blockedBy: ['low'] }),
        task('low'),
      ])
      // Top and low are both shown, but no path goes from top down to low
      expect(edgesOf(traverse('root', both, BOTH_WAYS))).toEqual([
        'root>low',
        'top>root',
      ])
    })
  })

  describe('cancelled tasks', () => {
    const cancelled = (id: string, links: { blockedBy?: string[] } = {}) =>
      task(id, { ...links, status: 'cancelled' })

    it('shows no node, line or placeholder for a listed cancelled task', () => {
      const graph = traverse(
        'a',
        lookupOf([
          task('a', { blockedBy: ['x', 'b'] }),
          task('b'),
          cancelled('x'),
        ])
      )
      expect(nodesOf(graph)).toEqual(['a@0', 'b@1'])
      expect(edgesOf(graph)).toEqual(['a>b'])
    })

    it('shows just the root when it lists only cancelled tasks', () => {
      const graph = traverse(
        'a',
        lookupOf([task('a', { blockedBy: ['x'] }), cancelled('x')])
      )
      expect(nodesOf(graph)).toEqual(['a@0'])
      expect(edgesOf(graph)).toEqual([])
    })

    it('follows nothing through a cancelled task', () => {
      const lookup = lookupOf([
        task('a', { blockedBy: ['x'] }),
        cancelled('x', { blockedBy: ['b', 'gone', 'broken'] }),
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
        cancelled('x', { blockedBy: ['a'] }),
      ])
      for (const rules of [UP, BOTH_WAYS]) {
        const graph = traverse('a', lookup, rules)
        expect(nodesOf(graph)).toEqual(['a@0', 'b@-1'])
        expect(edgesOf(graph)).toEqual(['b>a'])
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
      expect(edgesOf(graph)).toEqual(['a>b', 'b>c'])
    })

    it('breaks a cycle through a cancelled task', () => {
      const lookup = lookupOf([
        task('a', { blockedBy: ['b'] }),
        task('b', { blockedBy: ['x'] }),
        cancelled('x', { blockedBy: ['a'] }),
      ])
      const graph = traverse('a', lookup, BOTH_WAYS)
      expect(nodesOf(graph)).toEqual(['a@0', 'b@1'])
      expect(edgesOf(graph)).toEqual(['a>b'])
    })

    it('keeps the placeholders of ids with no task and unreadable files', () => {
      const graph = traverse(
        'a',
        lookupOf(
          [task('a', { blockedBy: ['x', 'gone', 'broken'] }), cancelled('x')],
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
    // A chain: top waits for mid, mid for the root, the root for low, low
    // for bottom; and a sibling, which waits for low too
    const lookup = lookupOf([
      task('top', { blockedBy: ['mid'] }),
      task('mid', { blockedBy: ['root'] }),
      task('root', { blockedBy: ['low'] }),
      task('low', { blockedBy: ['bottom'] }),
      task('bottom'),
      task('sibling', { blockedBy: ['low'] }),
    ])

    it('puts what the root waits for below it, the root at the top', () => {
      expect(nodesOf(traverse('root', lookup))).toEqual([
        'root@0',
        'low@1',
        'bottom@2',
      ])
    })

    it('puts what waits for the root above it, the root at the bottom', () => {
      expect(nodesOf(traverse('root', lookup, UP))).toEqual([
        'root@0',
        'mid@-1',
        'top@-2',
      ])
    })

    it('puts the root in the middle both ways', () => {
      const graph = traverse('root', lookup, BOTH_WAYS)
      // The sibling is reached only by going down to low, then up
      expect(nodesOf(graph)).toEqual([
        'root@0',
        'low@1',
        'mid@-1',
        'bottom@2',
        'top@-2',
      ])
      // The link no path follows isn't drawn
      expect(edgesOf(graph)).not.toContain('sibling>low')
    })

    it('puts a task as near both ways below the root (ties go below)', () => {
      // The root and A block each other: A is one step down and one up
      const cycle = lookupOf([
        task('root', { blockedBy: ['a'] }),
        task('a', { blockedBy: ['root'] }),
      ])
      const graph = traverse('root', cycle, BOTH_WAYS)
      expect(nodesOf(graph)).toEqual(['root@0', 'a@1'])
      expect(edgesOf(graph)).toEqual(['root>a', 'a>root'])
    })

    it('puts a task by its shortest path, ties going below', () => {
      // The root waits for A and P for the root. T waits for P and A waits
      // for T (2 down, 2 up): below. U only waits for P (2 up): above.
      const lookup = lookupOf([
        task('root', { blockedBy: ['a'] }),
        task('a', { blockedBy: ['t'] }),
        task('p', { blockedBy: ['root'] }),
        task('t', { blockedBy: ['p'] }),
        task('u', { blockedBy: ['a', 'p'] }),
      ])
      const graph = reachGraph('root', lookup, BOTH_WAYS)
      expect(nodesOf(graph)).toContain('t@2')
      expect(nodesOf(graph)).toContain('u@-2')
    })

    it('never moves the root, even when a path comes back to it', () => {
      const cycle = lookupOf([
        task('root', { blockedBy: ['a'] }),
        task('a', { blockedBy: ['b'] }),
        task('b', { blockedBy: ['root'] }),
      ])
      for (const rules of [DEFAULT_GRAPH_RULES, UP, BOTH_WAYS]) {
        const graph = traverse('root', cycle, rules)
        expect(graph?.nodes[0]).toMatchObject({ id: 'root', layer: 0 })
      }
    })
  })
})

describe('a task’s status changing', () => {
  const both: GraphRules = { down: Infinity, up: Infinity }

  // What the canvas draws from a graph, with every card the same size
  function drawing(graph: TaskGraph | undefined) {
    const nodes = (graph?.nodes ?? []).map(({ id, layer }) => ({
      id,
      layer,
      width: 256,
      height: 80,
    }))
    const {
      width,
      height,
      nodes: cards,
      edges,
    } = layoutGraph(nodes, graph?.edges ?? [])
    return { width, height, cards: [...cards.entries()], edges }
  }

  // Root blocks b, c and d, and waits for e and f. The project's tasks come
  // newest `updatedAt` first, so finishing a task (which sets its
  // `updatedAt`) moves it to the front.
  const links = {
    b: { blockedBy: ['root'] },
    c: { blockedBy: ['root'] },
    d: { blockedBy: ['root'] },
    e: {},
    f: {},
    g: { blockedBy: ['c', 'd'] },
    root: { blockedBy: ['e', 'f'] },
  }
  const ids = Object.keys(links) as (keyof typeof links)[]

  it('leaves the graph as it was, wherever the task moves among the tasks', () => {
    const before = traverseGraph(
      'root',
      lookupOf(ids.map((id) => task(id, links[id]))),
      both
    )
    for (const id of ids) {
      const finished = task(id, { ...links[id], status: 'finished' })
      const others = ids
        .filter((other) => other !== id)
        .map((other) => task(other, links[other]))
      const after = traverseGraph('root', lookupOf([finished, ...others]), both)
      expect(nodesOf(after), id).toEqual(nodesOf(before))
      expect(edgesOf(after), id).toEqual(edgesOf(before))
      expect(drawing(after), id).toEqual(drawing(before))
    }
  })

  it('leaves the graph as it was with the tasks in any order', () => {
    const tasks = ids.map((id) => task(id, links[id]))
    const graph = traverseGraph('root', lookupOf(tasks), both)
    const reversed = traverseGraph('root', lookupOf([...tasks].reverse()), both)
    expect(nodesOf(reversed)).toEqual(nodesOf(graph))
    expect(edgesOf(reversed)).toEqual(edgesOf(graph))
  })
})

describe('isEdgeCleared', () => {
  // The edge's blocker with a status, the task it blocks with the opposite
  // of what's asked, so reading the wrong end gives the wrong answer
  function clearedWith(status: ParsedProjectTask['content']['status']) {
    const blocked = status === 'finished' ? 'to_do' : 'finished'
    const graph = traverseGraph(
      'root',
      lookupOf([
        task('root', { blockedBy: ['blocker'], status: blocked }),
        task('blocker', { status }),
      ])
    )
    const edge = graph?.edges[0]
    if (graph === undefined || edge === undefined) throw new Error('No edge')
    return isEdgeCleared(edge, graph.nodes)
  }

  it('is cleared when the blocker is finished', () => {
    expect(clearedWith('finished')).toBe(true)
  })

  it('isn’t cleared by any other status of the blocker', () => {
    expect(clearedWith('backlog')).toBe(false)
    expect(clearedWith('to_do')).toBe(false)
    expect(clearedWith('in_progress')).toBe(false)
  })

  it('reads the blocker’s status when the link was followed up', () => {
    // Root is the blocker here, reached from the other side: the edge
    // still runs from the task that lists it
    const graph = traverseGraph(
      'root',
      lookupOf([
        task('root', { status: 'finished' }),
        task('waiting', { blockedBy: ['root'] }),
      ]),
      { down: 0, up: Infinity }
    )
    expect(edgesOf(graph)).toEqual(['waiting>root'])
    const edge = graph?.edges[0]
    if (graph === undefined || edge === undefined) throw new Error('No edge')
    expect(isEdgeCleared(edge, graph.nodes)).toBe(true)
  })

  it('tells each edge of a chain apart', () => {
    const graph = traverseGraph(
      'a',
      lookupOf([
        task('a', { blockedBy: ['b'] }),
        task('b', { blockedBy: ['c'], status: 'finished' }),
        task('c'),
      ])
    )
    expect(
      graph?.edges.map((edge) => isEdgeCleared(edge, graph.nodes))
    ).toEqual([true, false])
  })

  it('isn’t cleared by a placeholder, which can’t be seen to be finished', () => {
    const graph = traverseGraph(
      'root',
      lookupOf([task('root', { blockedBy: ['gone', 'broken'] })], ['broken'])
    )
    expect(nodesOf(graph)).toEqual([
      'root@0',
      'gone@1 unknown',
      'broken@1 unreadable',
    ])
    expect(
      graph?.edges.map((edge) => isEdgeCleared(edge, graph.nodes))
    ).toEqual([false, false])
  })

  it('goes by the task itself when it lists itself', () => {
    const graphOf = (status: ParsedProjectTask['content']['status']) =>
      traverseGraph('a', lookupOf([task('a', { blockedBy: ['a'], status })]))
    for (const [status, cleared] of [
      ['finished', true],
      ['to_do', false],
    ] as const) {
      const graph = graphOf(status)
      expect(
        graph?.edges.map((edge) => isEdgeCleared(edge, graph.nodes))
      ).toEqual([cleared])
    }
  })
})

describe('clearedOnTop', () => {
  const edge = (key: string, cleared: boolean) => ({ key, cleared })

  it('draws the cleared edges last, each kind in its own order', () => {
    const order = clearedOnTop([
      edge('a', true),
      edge('b', false),
      edge('c', true),
      edge('d', false),
    ])
    expect(order.map(({ key }) => key)).toEqual(['b', 'd', 'a', 'c'])
  })

  it('leaves the edges it’s given as they are', () => {
    const edges = [edge('a', true), edge('b', false)]
    clearedOnTop(edges)
    expect(edges.map(({ key }) => key)).toEqual(['a', 'b'])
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
