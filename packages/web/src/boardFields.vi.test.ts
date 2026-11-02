import { describe, expect, it } from 'vitest'
import type { TaskDto, TaskStatusDto } from '@monorepo/server/src/messages'
import {
  BOARD_FIELDS,
  DEFAULT_GROUPING,
  localDay,
} from '@monorepo/web/src/boardFields'
import { groupBoard } from '@monorepo/web/src/boardGrouping'
import type { BoardColumn } from '@monorepo/web/src/boardGrouping'
import { selectBoardTasks } from '@monorepo/web/src/projectSelectors'
import type { ProjectState } from '@monorepo/web/src/projectStore'

// The real fields (status and day), from a project's state to the board.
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

// Each column as `group: ids`, and its sections the same way
const summary = (columns: readonly BoardColumn[]) =>
  columns.map(({ group, tasks, sections }) => ({
    column: `${group}: ${ids(tasks).join(' ')}`,
    sections: sections?.map(
      ({ group, tasks }) => `${group}: ${ids(tasks).join(' ')}`
    ),
  }))

const projectState = state([
  task('a', '2026-11-02T10:00:00.000Z'),
  task('b', '2026-11-01T22:59:00.000Z'),
  task('c', '2026-10-31T23:30:00.000Z', 'in_progress'),
  task('d', '2026-10-31T12:00:00.000Z'),
  task('e', '2026-11-02T08:00:00.000Z', 'finished'),
  // The same time as `a`: then by id
  task('a0', '2026-11-02T10:00:00.000Z'),
])

describe('localDay', () => {
  it('is the day in the local time zone, not in UTC', () => {
    expect(localDay('2026-10-25T09:59:31.862Z')).toBe('2026-10-25')
    // 23:30 UTC is already the next day in Warsaw
    expect(localDay('2026-10-31T23:30:00.000Z')).toBe('2026-11-01')
    expect(localDay('2026-11-01T22:59:59.999Z')).toBe('2026-11-01')
  })
})

describe('the board fields', () => {
  const { tasks } = selectBoardTasks(projectState)

  it('start as status columns with day sections', () => {
    expect(DEFAULT_GROUPING).toEqual({ columns: 'status', sections: 'day' })
  })

  for (const layout of ['horizontal', 'vertical'] as const) {
    it(`make status columns (all five, in order) with local day sections, newest first, ${layout}`, () => {
      expect(
        summary(
          groupBoard(tasks, BOARD_FIELDS.status, BOARD_FIELDS.day, layout)
        )
      ).toEqual([
        { column: 'backlog: ', sections: [] },
        {
          column: 'to_do: a a0 b d',
          sections: ['2026-11-02: a a0', '2026-11-01: b', '2026-10-31: d'],
        },
        { column: 'in_progress: c', sections: ['2026-11-01: c'] },
        { column: 'finished: e', sections: ['2026-11-02: e'] },
        { column: 'cancelled: ', sections: [] },
      ])
    })
  }

  it('make day columns (only days with tasks) with status sections in board order, newest at the top when stacked', () => {
    expect(
      summary(
        groupBoard(tasks, BOARD_FIELDS.day, BOARD_FIELDS.status, 'vertical')
      )
    ).toEqual([
      {
        column: '2026-11-02: a a0 e',
        sections: ['to_do: a a0', 'finished: e'],
      },
      {
        column: '2026-11-01: b c',
        sections: ['to_do: b', 'in_progress: c'],
      },
      { column: '2026-10-31: d', sections: ['to_do: d'] },
    ])
  })

  it('put day columns side by side oldest first, so the newest is on the right', () => {
    expect(
      summary(
        groupBoard(tasks, BOARD_FIELDS.day, BOARD_FIELDS.status, 'horizontal')
      )
    ).toEqual([
      { column: '2026-10-31: d', sections: ['to_do: d'] },
      {
        column: '2026-11-01: b c',
        sections: ['to_do: b', 'in_progress: c'],
      },
      {
        column: '2026-11-02: a a0 e',
        sections: ['to_do: a a0', 'finished: e'],
      },
    ])
  })

  it('keep tasks newest first, then by id, with no sections', () => {
    expect(
      summary(groupBoard(tasks, BOARD_FIELDS.day, undefined, 'vertical'))
    ).toEqual([
      { column: '2026-11-02: a a0 e', sections: undefined },
      { column: '2026-11-01: b c', sections: undefined },
      { column: '2026-10-31: d', sections: undefined },
    ])
  })

  it('show groups by their labels, statuses with their colors', () => {
    expect(BOARD_FIELDS.status.label('in_progress')).toBe('In progress')
    expect(BOARD_FIELDS.status.accent?.('finished')).toBe('bg-system-green')
    expect(BOARD_FIELDS.day.accent).toBeUndefined()
    expect(BOARD_FIELDS.day.label('2026-10-25')).toBe(
      new Date(2026, 9, 25).toLocaleDateString(undefined, {
        dateStyle: 'medium',
      })
    )
  })
})

describe('selectBoardTasks', () => {
  it('keeps broken files apart, by id', () => {
    const broken = (id: string): TaskDto => ({
      id,
      path: `tasks/${id}.md`,
      content: { ok: false, error: `bad ${id}` },
    })
    const result = selectBoardTasks(
      state([broken('z'), task('a', '2026-11-02T10:00:00.000Z'), broken('y')])
    )
    expect(ids(result.tasks)).toEqual(['a'])
    expect(result.broken.map(({ task, error }) => [task.id, error])).toEqual([
      ['y', 'bad y'],
      ['z', 'bad z'],
    ])
  })
})
