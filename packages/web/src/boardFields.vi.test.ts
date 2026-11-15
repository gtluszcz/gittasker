import { describe, expect, it } from 'vitest'
import type {
  TaskDto,
  TaskStatusDto,
  TaskTypeDto,
} from '@monorepo/server/src/messages'
import {
  BOARD_FIELD_IDS,
  BOARD_FIELDS,
  DEFAULT_FILTERS,
  DEFAULT_GROUPING,
  FILTER_FIELD_IDS,
  FILTER_FIELDS,
  localDay,
  NO_TAG,
} from '@monorepo/web/src/boardFields'
import { filterTasks } from '@monorepo/web/src/boardFilters'
import { groupBoard } from '@monorepo/web/src/boardGrouping'
import { INITIAL_BOARD_PANE } from '@monorepo/web/src/boardLayout'
import { BookmarkFill } from '@monorepo/web/src/components/icons/BookmarkFill'
import { LadybugFill } from '@monorepo/web/src/components/icons/LadybugFill'
import { WrenchFill } from '@monorepo/web/src/components/icons/WrenchFill'
import type { BoardColumn } from '@monorepo/web/src/boardGrouping'
import { selectBoardTasks } from '@monorepo/web/src/projectSelectors'
import type { ProjectState } from '@monorepo/web/src/projectStore'

// The real fields (status, day, type and tag), from a project's state to the board.
// The days depend on the time zone: the web's Vitest config pins
// Europe/Warsaw (UTC+1 in late October after the DST change, UTC+2 before)

function task(
  id: string,
  updatedAt: string,
  status: TaskStatusDto = 'to_do',
  type: TaskTypeDto = 'feature',
  tags: string[] = []
): TaskDto {
  return {
    id,
    path: `tasks/${id}.md`,
    content: {
      ok: true,
      value: {
        title: id,
        version: 8,
        status,
        updatedAt,
        summary: '',
        areas: [],
        related: [],
        pr: null,
        type,
        createdAt: '2025-11-20T09:19:47.000Z',
        tags,
        blockedBy: [],
        description: '',
      },
    },
  }
}

function state(tasks: TaskDto[]): ProjectState {
  return {
    project: {
      id: 'abc123',
      name: 'repo',
      githubUrl: null,
      finalBranch: 'main',
    },
    worktrees: [{ path: '/repo', branch: 'main', tasks }],
    status: 'open',
    error: undefined,
    remoteTasks: [],
    fetch: null,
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
  task('b', '2026-11-01T22:59:00.000Z', 'to_do', 'fix'),
  task('c', '2026-10-31T23:30:00.000Z', 'in_progress', 'chore'),
  task('d', '2026-10-31T12:00:00.000Z'),
  task('e', '2026-11-02T08:00:00.000Z', 'finished', 'fix'),
  // The same time as `a`: then by id
  task('a0', '2026-11-02T10:00:00.000Z'),
])

describe('the Draft filter', () => {
  const TIME = '2026-11-02T10:00:00.000Z'
  // `a` is on the final branch, `b` only on its task's branch
  const { tasks } = selectBoardTasks({
    ...state([]),
    worktrees: [
      { path: '/repo', branch: 'main', tasks: [task('a', TIME)] },
      { path: '/repo/b', branch: 'tasks/b', tasks: [task('b', TIME)] },
    ],
  })
  const shown = (...groups: string[]) =>
    filterTasks(
      tasks,
      [{ field: 'draft', condition: { kind: 'oneOf', groups } }],
      FILTER_FIELDS
    ).map(({ task }) => task.id)

  it('is offered after the grouping fields, as a filter only', () => {
    expect(FILTER_FIELD_IDS).toEqual([...BOARD_FIELD_IDS, 'draft'])
    expect(FILTER_FIELDS.draft.name).toBe('Draft')
    expect(BOARD_FIELD_IDS).not.toContain('draft')
  })

  it('has the values Yes and No', () => {
    const field = FILTER_FIELDS.draft
    expect('groups' in field && field.groups.map(field.label)).toEqual([
      'Yes',
      'No',
    ])
  })

  it('shows the drafts, the others, or all of them', () => {
    expect(shown('yes')).toEqual(['b'])
    expect(shown('no')).toEqual(['a'])
    expect(shown('yes', 'no')).toEqual(['a', 'b'])
  })

  it('is what a new board pane starts with, set to No', () => {
    expect(DEFAULT_FILTERS).toEqual([
      { field: 'draft', condition: { kind: 'oneOf', groups: ['no'] } },
    ])
    expect(INITIAL_BOARD_PANE.filters).toBe(DEFAULT_FILTERS)
    expect(
      filterTasks(tasks, DEFAULT_FILTERS, FILTER_FIELDS).map(
        ({ task }) => task.id
      )
    ).toEqual(['a'])
  })
})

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
    it(`make status columns (only statuses with tasks, in order) with local day sections, newest first, ${layout}`, () => {
      expect(
        summary(
          groupBoard(tasks, BOARD_FIELDS.status, BOARD_FIELDS.day, layout)
        )
      ).toEqual([
        {
          column: 'to_do: a a0 b d',
          sections: ['2026-11-02: a a0', '2026-11-01: b', '2026-10-31: d'],
        },
        { column: 'in_progress: c', sections: ['2026-11-01: c'] },
        { column: 'finished: e', sections: ['2026-11-02: e'] },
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

  it('are offered as Status, Day, Type and Tag', () => {
    expect(BOARD_FIELD_IDS.map((id) => BOARD_FIELDS[id].name)).toEqual([
      'Status',
      'Day',
      'Type',
      'Tag',
    ])
  })

  for (const layout of ['horizontal', 'vertical'] as const) {
    it(`make type columns (only types with tasks, in type order) with status sections, ${layout}`, () => {
      const onlyFeatures = tasks.filter(
        ({ content }) => content.type === 'feature'
      )
      expect(
        summary(
          groupBoard(
            onlyFeatures,
            BOARD_FIELDS.type,
            BOARD_FIELDS.status,
            layout
          )
        )
      ).toEqual([{ column: 'feature: a a0 d', sections: ['to_do: a a0 d'] }])
      expect(
        summary(
          groupBoard(tasks, BOARD_FIELDS.type, BOARD_FIELDS.status, layout)
        )
      ).toEqual([
        { column: 'feature: a a0 d', sections: ['to_do: a a0 d'] },
        { column: 'fix: e b', sections: ['to_do: b', 'finished: e'] },
        { column: 'chore: c', sections: ['in_progress: c'] },
      ])
    })
  }

  it('make type sections (only types with tasks, in type order)', () => {
    expect(
      summary(
        groupBoard(tasks, BOARD_FIELDS.day, BOARD_FIELDS.type, 'vertical')
      )
    ).toEqual([
      { column: '2026-11-02: a a0 e', sections: ['feature: a a0', 'fix: e'] },
      { column: '2026-11-01: b c', sections: ['fix: b', 'chore: c'] },
      { column: '2026-10-31: d', sections: ['feature: d'] },
    ])
  })

  it('show groups by their labels, statuses with their dots, types with their icons', () => {
    expect(BOARD_FIELDS.status.label('in_progress')).toBe('In progress')
    expect(BOARD_FIELDS.status.mark?.('finished')).toEqual({
      kind: 'dot',
      color: 'bg-system-green',
    })
    expect(BOARD_FIELDS.day.mark).toBeUndefined()
    expect(
      ['feature', 'fix', 'chore'].map((type) => [
        BOARD_FIELDS.type.label(type),
        BOARD_FIELDS.type.mark?.(type),
      ])
    ).toEqual([
      [
        'Feature',
        { kind: 'icon', icon: BookmarkFill, color: 'text-system-red' },
      ],
      ['Fix', { kind: 'icon', icon: LadybugFill, color: 'text-system-orange' }],
      ['Chore', { kind: 'icon', icon: WrenchFill, color: 'text-system-gray' }],
    ])
    expect(BOARD_FIELDS.day.label('2026-10-25')).toBe(
      new Date(2026, 9, 25).toLocaleDateString(undefined, {
        dateStyle: 'medium',
      })
    )
  })
})

describe('the Tag field', () => {
  const { tasks } = selectBoardTasks(
    state([
      task('a', '2026-11-02T10:00:00.000Z', 'to_do', 'feature', [
        'statistics',
        'board',
      ]),
      task('b', '2026-11-02T09:00:00.000Z', 'finished', 'fix'),
      task('c', '2026-11-01T10:00:00.000Z', 'in_progress', 'feature', [
        'board',
      ]),
      task('d', '2026-11-01T09:00:00.000Z', 'to_do', 'chore', [
        'card-subtitle',
      ]),
    ])
  )

  for (const layout of ['horizontal', 'vertical'] as const) {
    it(`makes a column per tag in use, alphabetical, a task in each of its tags, No tag last, ${layout}`, () => {
      expect(
        summary(
          groupBoard(tasks, BOARD_FIELDS.tag, BOARD_FIELDS.status, layout)
        )
      ).toEqual([
        { column: 'board: a c', sections: ['to_do: a', 'in_progress: c'] },
        { column: 'card-subtitle: d', sections: ['to_do: d'] },
        { column: 'statistics: a', sections: ['to_do: a'] },
        { column: `${NO_TAG}: b`, sections: ['finished: b'] },
      ])
    })
  }

  it('makes tag sections in the same order', () => {
    expect(
      summary(
        groupBoard(tasks, BOARD_FIELDS.type, BOARD_FIELDS.tag, 'vertical')
      )
    ).toEqual([
      { column: 'feature: a c', sections: ['board: a c', 'statistics: a'] },
      { column: 'fix: b', sections: [`${NO_TAG}: b`] },
      { column: 'chore: d', sections: ['card-subtitle: d'] },
    ])
  })

  it('makes one No tag group when no task has tags', () => {
    const untagged = tasks.filter(({ content }) => content.tags.length === 0)
    expect(
      summary(groupBoard(untagged, BOARD_FIELDS.tag, undefined, 'vertical'))
    ).toEqual([{ column: `${NO_TAG}: b`, sections: undefined }])
  })

  it('shows a tag as it is written, with no mark', () => {
    expect(BOARD_FIELDS.tag.label('card-subtitle')).toBe('card-subtitle')
    expect(BOARD_FIELDS.tag.label(NO_TAG)).toBe('No tag')
    expect(BOARD_FIELDS.tag.mark).toBeUndefined()
  })

  it('keeps No tag apart from every possible tag', () => {
    // Tags are only lowercase letters, digits and hyphens
    expect(NO_TAG).toMatch(/[^a-z0-9-]/)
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
