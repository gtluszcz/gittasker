import { describe, expect, it } from 'vitest'
import type { TaskDto } from '@monorepo/server/src/messages'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'
import { matchTasks, moveActive } from '@monorepo/web/src/rootSearch'

// The Graph's root picker: which tasks match, and where the arrows go

function task(id: string, title: string): ParsedProjectTask {
  return {
    task: { id, path: `tasks/${id}.md` } as TaskDto,
    source: { kind: 'worktree', path: '/repo' },
    draft: false,
    content: {
      title,
      version: 8,
      status: 'to_do',
      updatedAt: '2026-11-02T10:00:00.000Z',
      summary: '',
      areas: [],
      related: [],
      pr: null,
      type: 'feature',
      createdAt: '2026-11-01T10:00:00.000Z',
      tags: [],
      blockedBy: [],
      description: '',
    },
  }
}

const tasks = [
  task('a', 'Add a Graph view'),
  task('b', 'Fix the board toolbar'),
  task('c', 'Split the page into panes'),
]

const ids = (list: readonly ParsedProjectTask[]) =>
  list.map((item) => item.task.id)

describe('matchTasks', () => {
  it('lists the tasks whose title contains the text, ignoring case', () => {
    expect(ids(matchTasks(tasks, 'graph'))).toEqual(['a'])
    expect(ids(matchTasks(tasks, 'THE'))).toEqual(['b', 'c'])
  })

  it('matches anywhere in the title, not only at word starts', () => {
    expect(ids(matchTasks(tasks, 'oolb'))).toEqual(['b'])
  })

  it('ignores the spaces around the text', () => {
    expect(ids(matchTasks(tasks, '  panes '))).toEqual(['c'])
  })

  it('lists every task, in the given order, when nothing is typed', () => {
    expect(ids(matchTasks(tasks, ''))).toEqual(['a', 'b', 'c'])
    expect(ids(matchTasks(tasks, '   '))).toEqual(['a', 'b', 'c'])
  })

  it('lists nothing when nothing matches', () => {
    expect(matchTasks(tasks, 'zebra')).toEqual([])
  })

  it('never lists a cancelled task, typed or not', () => {
    const cancelled = task('d', 'Add a Graph legend')
    const list = [
      ...tasks,
      {
        ...cancelled,
        content: { ...cancelled.content, status: 'cancelled' as const },
      },
    ]
    expect(ids(matchTasks(list, ''))).toEqual(['a', 'b', 'c'])
    expect(ids(matchTasks(list, 'graph'))).toEqual(['a'])
    expect(matchTasks(list, 'legend')).toEqual([])
  })

  it('lists tasks of every other status', () => {
    const list = (['backlog', 'to_do', 'in_progress', 'finished'] as const).map(
      (status) => {
        const item = task(status, 'Add a Graph view')
        return { ...item, content: { ...item.content, status } }
      }
    )
    expect(ids(matchTasks(list, 'graph'))).toEqual(ids(list))
  })
})

describe('moveActive', () => {
  it('moves down and up, wrapping around the ends', () => {
    expect(moveActive(3, 0, 1)).toBe(1)
    expect(moveActive(3, 2, 1)).toBe(0)
    expect(moveActive(3, 0, -1)).toBe(2)
    expect(moveActive(3, 2, -1)).toBe(1)
  })

  it('starts at the first going down, the last going up', () => {
    expect(moveActive(3, undefined, 1)).toBe(0)
    expect(moveActive(3, undefined, -1)).toBe(2)
  })

  it('has nowhere to go with no options', () => {
    expect(moveActive(0, undefined, 1)).toBeUndefined()
  })
})
