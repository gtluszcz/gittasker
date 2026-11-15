import { describe, expect, it } from 'vitest'
import type { TaskDto, TaskStatusDto } from '@monorepo/server/src/messages'
import { BOARD_FIELDS } from '@monorepo/web/src/boardFields'
import {
  chooseColumns,
  chooseSections,
  defineField,
  groupBoard,
} from '@monorepo/web/src/boardGrouping'
import type {
  BoardField,
  BoardGroup,
  BoardGrouping,
} from '@monorepo/web/src/boardGrouping'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'

// The grouping knows no field: these tests use made-up fields, and the
// checks that hold for any pair run over the real fields as well.

// A task whose title is its groups: `a/1` is in group `a` of `letter` and
// group `1` of `digit`. The status and time vary too, for the real fields.
function task(
  id: string,
  title: string,
  status: TaskStatusDto = 'to_do',
  updatedAt = '2026-11-02T10:00:00.000Z'
): ParsedProjectTask {
  return {
    task: { id, path: `tasks/${id}.md` } as TaskDto,
    source: { kind: 'worktree', path: '/repo' },
    draft: false,
    content: {
      title,
      version: 8,
      status,
      updatedAt,
      summary: '',
      areas: [],
      related: [],
      pr: null,
      type: 'feature',
      createdAt: '2025-11-20T09:19:47.000Z',
      // Its groups of the made-up `tags` field are its real tags too
      tags: title.split('/').slice(2),
      blockedBy: [],
      description: '',
    },
  }
}

// Fixed groups, in this order (only those with tasks are shown)
const letter = defineField({
  name: 'Letter',
  groupsOf: (task) => [task.content.title.split('/')[0] as 'a' | 'b' | 'c'],
  groups: ['c', 'a', 'b'],
  label: (group) => group.toUpperCase(),
  mark: (group) => ({ kind: 'dot', color: `bg-${group}` }),
})

// Open-ended groups, highest first: only those with tasks
const digit = defineField({
  name: 'Digit',
  groupsOf: (task) => [task.content.title.split('/')[1] ?? ''],
  compare: (a, b) => Number(b) - Number(a),
  label: (group) => `#${group}`,
})

// Several values per task (like `areas`), and a group of its own, `-`,
// for none
const tags = defineField({
  name: 'Tags',
  groupsOf: (task) => {
    const tags = task.content.title.split('/').slice(2)
    return tags.length > 0 ? tags : ['-']
  },
  compare: (a, b) => (a < b ? -1 : a > b ? 1 : 0),
  label: (group) => group,
})

// Newest first, as the board passes them
const tasks = [
  task('t1', 'a/1/x', 'to_do', '2026-11-02T10:00:00.000Z'),
  task('t2', 'b/2/x/y', 'finished', '2026-11-02T08:00:00.000Z'),
  task('t3', 'a/2', 'to_do', '2026-11-01T10:00:00.000Z'),
  task('t4', 'a/1/y/y', 'in_progress', '2026-10-31T23:30:00.000Z'),
  task('t5', 'b/3', 'finished', '2026-10-30T12:00:00.000Z'),
]

const ids = (tasks: readonly ParsedProjectTask[]) =>
  tasks.map(({ task }) => task.id)

const summary = (groups: readonly BoardGroup[]) =>
  groups.map(({ group, tasks }) => `${group}: ${ids(tasks).join(' ')}`)

describe('groupBoard', () => {
  it('makes columns only for fixed groups with tasks, in their order', () => {
    const columns = groupBoard(tasks, letter, undefined, 'horizontal')
    // No `c` column: it has no tasks
    expect(summary(columns)).toEqual(['a: t1 t3 t4', 'b: t2 t5'])
    expect(columns.map(({ sections }) => sections)).toEqual([
      undefined,
      undefined,
    ])
  })

  it('makes no columns without tasks', () => {
    expect(groupBoard([], letter, digit, 'horizontal')).toEqual([])
    expect(groupBoard([], digit, undefined, 'vertical')).toEqual([])
  })

  it('shows and hides a column as its tasks come and go', () => {
    // `c` gets a task: its column comes, in its place, first
    const arrived = [...tasks, task('t6', 'c/1')]
    expect(
      summary(groupBoard(arrived, letter, undefined, 'horizontal'))
    ).toEqual(['c: t6', 'a: t1 t3 t4', 'b: t2 t5'])
    // `b` loses its last tasks: its column goes
    const left = tasks.filter((t) => !t.content.title.startsWith('b/'))
    expect(summary(groupBoard(left, letter, undefined, 'vertical'))).toEqual([
      'a: t1 t3 t4',
    ])
  })

  it('makes columns only for open-ended groups with tasks, in order', () => {
    expect(summary(groupBoard(tasks, digit, undefined, 'horizontal'))).toEqual([
      '3: t5',
      '2: t2 t3',
      '1: t1 t4',
    ])
  })

  it('makes sections only for groups with tasks, fixed or not', () => {
    const byDigit = groupBoard(tasks, digit, letter, 'horizontal')
    expect(byDigit.map(({ sections }) => summary(sections ?? []))).toEqual([
      ['b: t5'],
      ['a: t3', 'b: t2'],
      ['a: t1 t4'],
    ])
    const byLetter = groupBoard(tasks, letter, digit, 'horizontal')
    expect(byLetter.map(({ sections }) => summary(sections ?? []))).toEqual([
      ['2: t3', '1: t1 t4'],
      ['3: t5', '2: t2'],
    ])
  })

  it('puts a task with several groups in each, once', () => {
    expect(summary(groupBoard(tasks, tags, undefined, 'horizontal'))).toEqual([
      '-: t3 t5',
      'x: t1 t2',
      'y: t2 t4',
    ])
    const sections = groupBoard(tasks, letter, tags, 'horizontal').map(
      ({ sections }) => summary(sections ?? [])
    )
    expect(sections).toEqual([
      ['-: t3', 'x: t1', 'y: t4'],
      ['-: t5', 'x: t2', 'y: t2'],
    ])
  })

  it('reverses only columns side by side, for a field that asks', () => {
    const reversed: BoardField = { ...digit, reverseHorizontally: true }
    const columns = (layout: 'horizontal' | 'vertical') =>
      groupBoard(tasks, reversed, letter, layout)
    expect(summary(columns('vertical'))).toEqual([
      '3: t5',
      '2: t2 t3',
      '1: t1 t4',
    ])
    expect(summary(columns('horizontal'))).toEqual([
      '1: t1 t4',
      '2: t2 t3',
      '3: t5',
    ])
    // Sections keep the field's order, in either layout
    expect(
      summary(
        groupBoard(tasks, letter, reversed, 'horizontal')[1]?.sections ?? []
      )
    ).toEqual(['3: t5', '2: t2'])
  })

  it('reflects a changed task after grouping again', () => {
    const changed = tasks.map((t) =>
      t.task.id === 't5' ? task('t5', 'c/1') : t
    )
    expect(
      summary(groupBoard(changed, letter, undefined, 'horizontal'))
    ).toEqual(['c: t5', 'a: t1 t3 t4', 'b: t2'])
  })

  // Every ordered pair of different fields, made-up and real alike: what
  // holds for any choice in the toolbar
  const fields: [string, BoardField][] = [
    ['letter', letter],
    ['digit', digit],
    ['tags', tags],
    ...Object.entries(BOARD_FIELDS),
  ]
  // The tasks of `list` in `field`'s `group`, in their order
  const inGroup = (
    list: readonly ParsedProjectTask[],
    field: BoardField,
    group: string
  ) => ids(list.filter((task) => field.groupsOf(task).includes(group)))
  for (const [columnsName, columns] of fields) {
    for (const [sectionsName, sections] of fields) {
      if (columnsName === sectionsName) continue
      for (const layout of ['horizontal', 'vertical'] as const) {
        it(`keeps every task, in order, for ${columnsName} columns with ${sectionsName} sections, ${layout}`, () => {
          const board = groupBoard(tasks, columns, sections, layout)
          // Columns in the field's order, reversed side by side if it asks
          const order = groupBoard(tasks, columns, sections, 'vertical').map(
            ({ group }) => group
          )
          if (layout === 'horizontal' && columns.reverseHorizontally === true) {
            order.reverse()
          }
          expect(board.map(({ group }) => group)).toEqual(order)
          // Every task is on the board
          const shown = new Set(ids(board.flatMap(({ tasks }) => tasks)))
          expect([...shown].sort()).toEqual(ids(tasks).sort())
          expect(new Set(board.map(({ group }) => group)).size).toBe(
            board.length
          )
          for (const column of board) {
            // No column is empty
            expect(column.tasks.length).toBeGreaterThan(0)
            // A column holds exactly its group's tasks, in the given order…
            expect(ids(column.tasks)).toEqual(
              inGroup(tasks, columns, column.group)
            )
            // …and its sections, none empty, all of them between them, each
            // in the given order
            const inSections = column.sections ?? []
            expect(inSections.every(({ tasks }) => tasks.length > 0)).toBe(true)
            expect(
              [...new Set(ids(inSections.flatMap(({ tasks }) => tasks)))].sort()
            ).toEqual(ids(column.tasks).sort())
            for (const section of inSections) {
              expect(ids(section.tasks)).toEqual(
                inGroup(column.tasks, sections, section.group)
              )
            }
          }
        })
      }
    }
  }
})

describe('chooseColumns and chooseSections', () => {
  const start: BoardGrouping = { columns: 'a', sections: 'b' }

  it('swaps the two when the columns take the sections’ field', () => {
    expect(chooseColumns(start, 'b')).toEqual({ columns: 'b', sections: 'a' })
  })

  it('keeps the sections when the columns take another field', () => {
    expect(chooseColumns(start, 'c')).toEqual({ columns: 'c', sections: 'b' })
    expect(chooseColumns({ columns: 'a', sections: null }, 'b')).toEqual({
      columns: 'b',
      sections: null,
    })
  })

  it('never gives the sections the columns’ field', () => {
    expect(chooseSections(start, 'a')).toBe(start)
    expect(chooseSections(start, 'c')).toEqual({ columns: 'a', sections: 'c' })
    expect(chooseSections(start, null)).toEqual({
      columns: 'a',
      sections: null,
    })
  })

  it('changes nothing when the choice is the current one', () => {
    expect(chooseColumns(start, 'a')).toBe(start)
    expect(chooseSections(start, 'b')).toBe(start)
  })
})
