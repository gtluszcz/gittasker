import { describe, expect, it } from 'vitest'
import type {
  TaskDto,
  TaskStatusDto,
  WorktreeDto,
} from '@monorepo/server/src/messages'
import {
  cyclesToWarnAbout,
  cycleWarningMessage,
  findBlockedByCycles,
} from '@monorepo/web/src/blockedByCycles'
import type { BlockedByCycle } from '@monorepo/web/src/blockedByCycles'
import {
  DEFAULT_BLOCKER_DEPTHS,
  graphRules,
} from '@monorepo/web/src/graphBlockers'
import { selectBlockedByCycles } from '@monorepo/web/src/projectSelectors'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'
import type { ProjectState } from '@monorepo/web/src/projectStore'
import { traverseGraph } from '@monorepo/web/src/taskGraph'

// Finding `blockedBy` cycles in all the project's tasks, and which of them
// a Graph pane warns about

function task(
  id: string,
  blockedBy: readonly string[] = [],
  status: TaskStatusDto = 'to_do'
): ParsedProjectTask {
  const content = {
    title: `Task ${id}`,
    version: 8,
    status,
    updatedAt: '2026-11-02T10:00:00.000Z',
    summary: '',
    areas: [],
    related: [],
    pr: null,
    type: 'feature',
    createdAt: '2026-11-01T10:00:00.000Z',
    tags: [],
    blockedBy,
    description: '',
  } as unknown as ParsedProjectTask['content']
  return {
    task: {
      id,
      path: `tasks/${id}.md`,
      content: { ok: true, value: content },
    } as TaskDto,
    source: { kind: 'worktree', path: '/repo' },
    draft: false,
    content,
  }
}

function ids(cycles: readonly BlockedByCycle[]): string[][] {
  return cycles.map((cycle) => cycle.map(({ task }) => task.id))
}

function found(...tasks: ParsedProjectTask[]): string[][] {
  return ids(findBlockedByCycles(tasks))
}

describe('findBlockedByCycles', () => {
  it('finds nothing with no tasks or no cycle', () => {
    expect(found()).toEqual([])
    expect(found(task('a'), task('b', ['a']), task('c', ['b']))).toEqual([])
  })

  it('finds nothing when tasks share a blocker', () => {
    expect(
      found(
        task('top', ['left', 'right']),
        task('left', ['bottom']),
        task('right', ['bottom']),
        task('bottom')
      )
    ).toEqual([])
  })

  it('finds two tasks blocking each other', () => {
    expect(found(task('a', ['b']), task('b', ['a']))).toEqual([['a', 'b']])
  })

  it('finds tasks blocking each other through other tasks', () => {
    expect(found(task('a', ['b']), task('b', ['c']), task('c', ['a']))).toEqual(
      [['a', 'b', 'c']]
    )
  })

  it('finds a task listing itself', () => {
    expect(found(task('a', ['a']), task('b', ['a']))).toEqual([['a']])
  })

  it('leaves out tasks that only lead to a cycle or come from one', () => {
    expect(
      found(
        task('before', ['a']),
        task('a', ['b']),
        task('b', ['a', 'after']),
        task('after')
      )
    ).toEqual([['a', 'b']])
  })

  it('lists separate cycles separately', () => {
    expect(
      found(
        task('a', ['b']),
        task('b', ['a']),
        task('c', ['d']),
        task('d', ['c']),
        task('e', ['e'])
      )
    ).toEqual([['a', 'b'], ['c', 'd'], ['e']])
  })

  it('keeps cycles joined one way apart', () => {
    expect(
      found(
        task('a', ['b']),
        task('b', ['a', 'c']),
        task('c', ['d']),
        task('d', ['c'])
      )
    ).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ])
  })

  it('lists tasks tangled in several loops once, as one cycle', () => {
    // Loops a-b and b-c, and a-b-c around them
    expect(
      found(task('a', ['b']), task('b', ['a', 'c']), task('c', ['b', 'a']))
    ).toEqual([['a', 'b', 'c']])
  })

  it('keeps the order of the tasks it was given', () => {
    expect(
      found(
        task('z', ['z']),
        task('m', ['b']),
        task('c', ['c']),
        task('b', ['m'])
      )
    ).toEqual([['z'], ['m', 'b'], ['c']])
  })

  it('ignores ids with no task, like an unreadable file', () => {
    expect(found(task('a', ['gone']), task('b', ['a', 'gone']))).toEqual([])
    // The loop's last link is a file that can't be read, so not in `tasks`
    expect(found(task('a', ['broken']), task('b', ['a']))).toEqual([])
  })

  it('doesn’t count a cancelled task', () => {
    expect(
      found(task('a', ['b']), task('b', ['c'], 'cancelled'), task('c', ['a']))
    ).toEqual([])
    expect(found(task('a', ['a'], 'cancelled'))).toEqual([])
  })

  it('keeps what’s still a loop without the cancelled task', () => {
    expect(
      found(
        task('a', ['b']),
        task('b', ['a', 'c']),
        task('c', ['a'], 'cancelled')
      )
    ).toEqual([['a', 'b']])
  })

  it('leaves out a cycle whose tasks are all finished', () => {
    expect(
      found(task('a', ['b'], 'finished'), task('b', ['a'], 'finished'))
    ).toEqual([])
    expect(found(task('a', ['a'], 'finished'))).toEqual([])
  })

  it.each(['backlog', 'to_do', 'in_progress'] as const)(
    'keeps a cycle with a %s task, the finished ones included',
    (status) => {
      expect(
        found(task('a', ['b'], 'finished'), task('b', ['a'], status))
      ).toEqual([['a', 'b']])
    }
  )

  it('handles very long chains, in a loop or not', () => {
    const length = 200_000
    const id = (index: number) => `t${String(index)}`
    const loop = Array.from({ length }, (_, index) =>
      task(id(index), [id((index + 1) % length)])
    )
    expect(findBlockedByCycles(loop)[0]).toHaveLength(length)
    const chain = Array.from({ length }, (_, index) =>
      task(id(index), index + 1 < length ? [id(index + 1)] : [])
    )
    expect(findBlockedByCycles(chain)).toEqual([])
  })
})

describe('cyclesToWarnAbout', () => {
  const tasks = [
    task('a', ['b']),
    task('b', ['c']),
    task('c', ['a']),
    task('apart', ['apart']),
    task('clear'),
    task('stuck', ['a']),
  ]
  const lookup = {
    tasks: new Map(tasks.map((task) => [task.task.id, task])),
    unreadable: new Set<string>(),
  }
  const cycles = findBlockedByCycles(tasks)
  const graph = (root: string, depths = DEFAULT_BLOCKER_DEPTHS) =>
    traverseGraph(root, lookup, graphRules(depths))

  it('warns about nothing with no graph', () => {
    expect(cyclesToWarnAbout(cycles, undefined)).toEqual([])
  })

  it('warns about a cycle with a task on the graph, and only that', () => {
    expect(ids(cyclesToWarnAbout(cycles, graph('a')))).toEqual([
      ['a', 'b', 'c'],
    ])
    expect(ids(cyclesToWarnAbout(cycles, graph('apart')))).toEqual([['apart']])
  })

  it('warns when the graph only reaches a cycle', () => {
    expect(ids(cyclesToWarnAbout(cycles, graph('stuck')))).toEqual([
      ['a', 'b', 'c'],
    ])
  })

  it('warns about nothing for a graph that shares no task with a cycle', () => {
    expect(cyclesToWarnAbout(cycles, graph('clear'))).toEqual([])
  })

  it('lists the whole cycle when the Blockers depths hide part of it', () => {
    const narrow = graph('a', { down: 'off', up: 'off' })
    expect(narrow?.nodes.map((node) => node.id)).toEqual(['a'])
    expect(ids(cyclesToWarnAbout(cycles, narrow))).toEqual([['a', 'b', 'c']])
  })

  it('warns about nothing with a cancelled root, which has no graph', () => {
    const cancelled = task('cancelled', ['a'], 'cancelled')
    const root = traverseGraph('cancelled', {
      ...lookup,
      tasks: new Map([...lookup.tasks, ['cancelled', cancelled]]),
    })
    expect(root).toBeUndefined()
    expect(cyclesToWarnAbout(cycles, root)).toEqual([])
  })

  it('doesn’t count a placeholder as shown', () => {
    expect(
      cyclesToWarnAbout(cycles, {
        nodes: [{ id: 'a', layer: 0, kind: 'unknown' }],
        edges: [],
      })
    ).toEqual([])
  })
})

describe('cycleWarningMessage', () => {
  const one = [task('a')]
  const two = [task('b'), task('c')]

  it('says the tasks can never be finished', () => {
    expect(cycleWarningMessage([one])).toContain('it can never be finished')
    expect(cycleWarningMessage([two])).toContain(
      'these tasks can never be finished'
    )
  })

  it('counts several cycles', () => {
    expect(cycleWarningMessage([one, two])).toBe(
      '2 cycles: these tasks can never be finished'
    )
  })
})

describe('selectBlockedByCycles', () => {
  const state = (...tasks: ParsedProjectTask[]) =>
    ({
      project: undefined,
      status: 'open',
      error: undefined,
      remoteTasks: [],
      fetch: null,
      worktrees: [
        {
          path: '/repo',
          branch: 'main',
          tasks: tasks.map(({ task }) => task),
        } as WorktreeDto,
      ],
    }) satisfies ProjectState

  it('follows the tasks, and keeps its result until they change', () => {
    const looping = state(task('a', ['b']), task('b', ['a']))
    const cycles = selectBlockedByCycles(looping)
    expect(ids(cycles)).toEqual([['a', 'b']])
    expect(selectBlockedByCycles({ ...looping })).toBe(cycles)
    expect(selectBlockedByCycles(state(task('a', ['b']), task('b')))).toEqual(
      []
    )
  })
})
