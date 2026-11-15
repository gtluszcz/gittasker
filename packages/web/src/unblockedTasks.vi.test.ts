import { describe, expect, it } from 'vitest'
import type {
  TaskDto,
  TaskStatusDto,
  WorktreeDto,
} from '@monorepo/server/src/messages'
import { findBlockedByCycles } from '@monorepo/web/src/blockedByCycles'
import { DEFAULT_SPACING } from '@monorepo/web/src/graphLayout'
import { MAX_ZOOM, MIN_ZOOM, ZOOM_STEPS } from '@monorepo/web/src/graphZoom'
import { selectUnblockedTasks } from '@monorepo/web/src/projectSelectors'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'
import type { ProjectState } from '@monorepo/web/src/projectStore'
import {
  CARD_GLOW,
  CARD_GLOW_MIN,
  cardGlow,
  findUnblockedTasks,
  graphCardMark,
} from '@monorepo/web/src/unblockedTasks'

// Which tasks the Graph marks as ready to start, from all the project's
// tasks, and how thick the mark is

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

function brokenTask(id: string): TaskDto {
  return {
    id,
    path: `tasks/${id}.md`,
    content: { ok: false, error: 'Missing title' },
  } as TaskDto
}

function unblocked(...tasks: ParsedProjectTask[]): string[] {
  return [...findUnblockedTasks(tasks, findBlockedByCycles(tasks))].sort()
}

describe('findUnblockedTasks', () => {
  it('marks a task with no blockers, in the backlog or to do', () => {
    expect(unblocked(task('a', [], 'backlog'), task('b', [], 'to_do'))).toEqual(
      ['a', 'b']
    )
  })

  it('never marks a task in progress, finished or cancelled', () => {
    expect(
      unblocked(
        task('a', [], 'in_progress'),
        task('b', [], 'finished'),
        task('c', [], 'cancelled')
      )
    ).toEqual([])
  })

  it('marks a task once every blocker is finished', () => {
    expect(
      unblocked(
        task('a', ['b', 'c']),
        task('b', [], 'finished'),
        task('c', [], 'finished')
      )
    ).toEqual(['a'])
  })

  it.each<TaskStatusDto>(['backlog', 'to_do', 'in_progress'])(
    'keeps a task blocked by a task that is %s',
    (status) => {
      expect(
        unblocked(
          task('a', ['b', 'c']),
          task('b', [], 'finished'),
          task('c', [], status)
        )
      ).not.toContain('a')
    }
  )

  it('marks every task that can be done in parallel', () => {
    expect(
      unblocked(
        task('root', ['left', 'right']),
        task('left', ['done']),
        task('right', ['done']),
        task('done', [], 'finished')
      )
    ).toEqual(['left', 'right'])
  })

  it('moves on along a chain as its tasks are finished', () => {
    const chain = (first: TaskStatusDto, second: TaskStatusDto) =>
      unblocked(
        task('c', ['b']),
        task('b', ['a'], second),
        task('a', [], first)
      )
    expect(chain('to_do', 'to_do')).toEqual(['a'])
    expect(chain('in_progress', 'to_do')).toEqual([])
    expect(chain('finished', 'to_do')).toEqual(['b'])
    expect(chain('finished', 'finished')).toEqual(['c'])
  })

  // The rule is given all the project's tasks and no graph, so what a pane
  // draws can't change the answer
  it('counts a blocker the pane does not show', () => {
    expect(
      unblocked(task('shown', ['hidden']), task('hidden', [], 'in_progress'))
    ).toEqual([])
  })

  it('lets a cancelled blocker through', () => {
    expect(unblocked(task('a', ['b']), task('b', [], 'cancelled'))).toEqual([
      'a',
    ])
  })

  it('ignores what a cancelled blocker is itself blocked by', () => {
    expect(
      unblocked(
        task('a', ['b']),
        task('b', ['c'], 'cancelled'),
        task('c', [], 'in_progress')
      )
    ).toEqual(['a'])
  })

  it('keeps a task blocked by an id with no task', () => {
    expect(unblocked(task('a', ['gone']))).toEqual([])
  })

  it('never marks a task in a cycle', () => {
    expect(unblocked(task('a', ['b']), task('b', ['a']))).toEqual([])
    expect(unblocked(task('a', ['a']))).toEqual([])
  })

  it('never marks a task in a cycle, even with its blockers finished', () => {
    expect(unblocked(task('a', ['b']), task('b', ['a'], 'finished'))).toEqual(
      []
    )
  })

  it('keeps a task waiting for a cycle blocked', () => {
    expect(
      unblocked(task('a', ['b']), task('b', ['c']), task('c', ['b']))
    ).toEqual([])
  })

  it('reads a loop through a cancelled task as no cycle', () => {
    expect(unblocked(task('a', ['b']), task('b', ['a'], 'cancelled'))).toEqual([
      'a',
    ])
  })
})

describe('selectUnblockedTasks', () => {
  const state = (...tasks: TaskDto[]) =>
    ({
      project: undefined,
      status: 'open',
      error: undefined,
      remoteTasks: [],
      fetch: null,
      worktrees: [{ path: '/repo', tasks } as WorktreeDto],
    }) satisfies ProjectState

  it('follows the tasks, and keeps its result until they change', () => {
    const waiting = state(task('a', ['b']).task, task('b').task)
    const result = selectUnblockedTasks(waiting)
    expect([...result]).toEqual(['b'])
    expect(selectUnblockedTasks({ ...waiting })).toBe(result)
    expect([
      ...selectUnblockedTasks(
        state(task('a', ['b']).task, task('b', [], 'finished').task)
      ),
    ]).toEqual(['a'])
  })

  it('keeps a task blocked by a file that can not be read', () => {
    expect([
      ...selectUnblockedTasks(state(task('a', ['b']).task, brokenTask('b'))),
    ]).toEqual([])
  })
})

describe('graphCardMark', () => {
  it('marks a finished task as finished', () => {
    expect(graphCardMark(task('a', [], 'finished'), new Set())).toBe('finished')
  })

  it('marks an unblocked task as unblocked', () => {
    expect(graphCardMark(task('a', [], 'to_do'), new Set(['a']))).toBe(
      'unblocked'
    )
    expect(graphCardMark(task('a', [], 'backlog'), new Set(['a']))).toBe(
      'unblocked'
    )
  })

  it('leaves any other task unmarked', () => {
    for (const status of [
      'backlog',
      'to_do',
      'in_progress',
      'cancelled',
    ] as const) {
      expect(graphCardMark(task('a', [], status), new Set()), status).toBe(
        undefined
      )
    }
  })

  it('gives a card one mark at most', () => {
    expect(graphCardMark(task('a', [], 'finished'), new Set(['a']))).toBe(
      'finished'
    )
  })
})

describe('cardGlow', () => {
  const zooms = [MIN_ZOOM, ...ZOOM_STEPS, MAX_ZOOM]

  it('is the glow at 100%, and scales with the card above it', () => {
    expect(cardGlow(1)).toEqual(CARD_GLOW)
    expect(cardGlow(2)).toEqual(CARD_GLOW)
  })

  it('is never smaller on screen than the least', () => {
    for (const zoom of zooms) {
      const { blur, spread } = cardGlow(zoom)
      expect(blur * zoom, String(zoom)).toBeGreaterThanOrEqual(
        CARD_GLOW_MIN.blur - 1e-9
      )
      expect(spread * zoom, String(zoom)).toBeGreaterThanOrEqual(
        CARD_GLOW_MIN.spread - 1e-9
      )
    }
  })

  it('stops short of the next card at every zoom', () => {
    for (const zoom of zooms) {
      const { blur, spread } = cardGlow(zoom)
      expect(blur + spread, String(zoom)).toBeLessThan(DEFAULT_SPACING.nodeGap)
    }
  })
})
