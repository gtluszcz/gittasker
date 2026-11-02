import { describe, expect, it } from 'vitest'
import type { TaskDto, TaskStatusDto } from '@monorepo/server/src/messages'
import {
  groupByDay,
  localDay,
  selectBoard,
} from '@monorepo/web/src/projectSelectors'
import type { ProjectState } from '@monorepo/web/src/projectStore'

// The days depend on the time zone: the web's Vitest config pins
// Europe/Warsaw (UTC+1 in late October after the DST change, UTC+2 before)

function task(
  id: string,
  updatedAt: string,
  status: TaskStatusDto = 'to_do'
): TaskDto {
  return {
    id,
    path: `tasks/${id}.md`,
    content: {
      ok: true,
      value: {
        title: id,
        version: 5,
        status,
        updatedAt,
        summary: '',
        areas: [],
        related: [],
        pr: null,
        type: 'feature',
        description: '',
      },
    },
  }
}

function state(tasks: TaskDto[]): ProjectState {
  return {
    project: { id: 'abc123', name: 'repo', githubUrl: null },
    worktrees: [{ path: '/repo', tasks }],
    status: 'open',
    error: undefined,
  }
}

const ids = (tasks: readonly { task: TaskDto }[]) =>
  tasks.map(({ task }) => task.id)

describe('localDay', () => {
  it('is the day in the local time zone, not in UTC', () => {
    expect(localDay('2026-10-25T09:59:31.862Z')).toBe('2026-10-25')
    // 23:30 UTC is already the next day in Warsaw
    expect(localDay('2026-10-31T23:30:00.000Z')).toBe('2026-11-01')
    expect(localDay('2026-11-01T22:59:59.999Z')).toBe('2026-11-01')
  })
})

describe('selectBoard days', () => {
  it('groups each column by local day, newest day first', () => {
    const board = selectBoard(
      state([
        task('a', '2026-11-02T10:00:00.000Z'),
        task('b', '2026-11-01T22:59:00.000Z'),
        task('c', '2026-10-31T23:30:00.000Z'),
        task('d', '2026-10-31T12:00:00.000Z'),
        task('e', '2026-11-02T08:00:00.000Z', 'finished'),
        // The same time as `a`: then by id
        task('a0', '2026-11-02T10:00:00.000Z'),
      ])
    )
    const toDo = board.columns.find(({ status }) => status === 'to_do')
    expect(ids(toDo?.tasks ?? [])).toEqual(['a', 'a0', 'b', 'c', 'd'])
    expect(
      toDo?.days.map(({ day, tasks }) => ({ day, ids: ids(tasks) }))
    ).toEqual([
      { day: '2026-11-02', ids: ['a', 'a0'] },
      { day: '2026-11-01', ids: ['b', 'c'] },
      { day: '2026-10-31', ids: ['d'] },
    ])
    const finished = board.columns.find(({ status }) => status === 'finished')
    expect(finished?.days.map(({ day }) => day)).toEqual(['2026-11-02'])
    const backlog = board.columns.find(({ status }) => status === 'backlog')
    expect(backlog?.days).toEqual([])
  })

  it('keeps the order of the tasks it is given', () => {
    const board = selectBoard(
      state([
        task('x', '2026-10-25T09:59:31.862Z'),
        task('y', '2026-10-25T09:59:31.862Z'),
      ])
    )
    const tasks = board.columns.find(({ status }) => status === 'to_do')?.tasks
    const days = groupByDay(tasks ?? [])
    expect(days).toHaveLength(1)
    expect(ids(days[0]?.tasks ?? [])).toEqual(['x', 'y'])
  })
})
