import { describe, expect, it } from 'vitest'
import type { TaskDto, TaskStatusDto } from '@monorepo/server/src/messages'
import { FILTER_FIELD_IDS, FILTER_FIELDS } from '@monorepo/web/src/boardFields'
import {
  describeCondition,
  filterChoices,
  filterTasks,
  inChoiceOrder,
  removeFilter,
  restrictField,
  sameFilters,
  setFilter,
  unfilteredFields,
} from '@monorepo/web/src/boardFilters'
import type { BoardFilter } from '@monorepo/web/src/boardFilters'
import { defineField, groupBoard } from '@monorepo/web/src/boardGrouping'
import type { BoardColumn } from '@monorepo/web/src/boardGrouping'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'

// The filters know no field: these tests use made-up fields, and the
// checks that hold for any field run over the real fields as well.

// A task whose title is its groups: `a/1/x` is in group `a` of `letter`,
// group `1` of `digit` and group `x` of `tags`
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

// Fixed groups, in this order
const letter = defineField({
  name: 'Letter',
  groupsOf: (task) => [task.content.title.split('/')[0] as 'a' | 'b' | 'c'],
  groups: ['c', 'a', 'b'],
  label: (group) => group.toUpperCase(),
  mark: (group) => ({ kind: 'dot', color: `bg-${group}` }),
})

// Open-ended groups, highest first
const digit = defineField({
  name: 'Digit',
  groupsOf: (task) => [task.content.title.split('/')[1] ?? ''],
  compare: (a, b) => Number(b) - Number(a),
  label: (group) => `#${group}`,
})

// Several values per task, and a group of its own, `-`, for none
const tags = defineField({
  name: 'Tags',
  groupsOf: (task) => {
    const tags = task.content.title.split('/').slice(2)
    return tags.length > 0 ? tags : ['-']
  },
  compare: (a, b) => (a < b ? -1 : a > b ? 1 : 0),
  label: (group) => group,
})

const fields = { letter, digit, tags }
type FieldId = keyof typeof fields

// Newest first, as the board passes them
const tasks = [
  task('t1', 'a/1/x', 'to_do', '2026-11-02T10:00:00.000Z'),
  task('t2', 'b/2/x/y', 'finished', '2026-11-02T08:00:00.000Z'),
  task('t3', 'a/2', 'to_do', '2026-11-01T10:00:00.000Z'),
  task('t4', 'a/1/y', 'in_progress', '2026-10-31T23:30:00.000Z'),
  task('t5', 'b/3', 'backlog', '2026-10-30T09:00:00.000Z'),
]

function oneOf<Id extends string>(
  field: Id,
  ...groups: string[]
): BoardFilter<Id> {
  return { field, condition: { kind: 'oneOf', groups } }
}

const ids = (list: readonly ParsedProjectTask[]) =>
  list.map((task) => task.task.id)

// Each column's group and its tasks' ids
const summary = (board: readonly BoardColumn[]) =>
  board.map((column) => [column.group, ids(column.tasks)])

describe('filterTasks', () => {
  it('keeps every task, as given, with no filters', () => {
    expect(filterTasks(tasks, [], fields)).toBe(tasks)
  })

  it('keeps the tasks with any of a filter’s values, in order', () => {
    expect(ids(filterTasks(tasks, [oneOf('digit', '1', '3')], fields))).toEqual(
      ['t1', 't4', 't5']
    )
  })

  it('keeps only the tasks that match every filter', () => {
    expect(
      ids(
        filterTasks(
          tasks,
          [oneOf('letter', 'a'), oneOf('digit', '2', '3')],
          fields
        )
      )
    ).toEqual(['t3'])
  })

  it('matches a task with several values by any of them', () => {
    expect(ids(filterTasks(tasks, [oneOf('tags', 'y')], fields))).toEqual([
      't2',
      't4',
    ])
    expect(ids(filterTasks(tasks, [oneOf('tags', '-')], fields))).toEqual([
      't3',
      't5',
    ])
  })

  it('keeps none when no task matches', () => {
    expect(filterTasks(tasks, [oneOf('letter', 'c')], fields)).toEqual([])
  })

  it('follows a changed task when filtered again', () => {
    const filters = [oneOf<FieldId>('letter', 'b')]
    expect(ids(filterTasks(tasks, filters, fields))).toEqual(['t2', 't5'])
    const edited = tasks.map((current) =>
      current.task.id === 't1' ? task('t1', 'b/1/x') : current
    )
    const moved = edited.map((current) =>
      current.task.id === 't5' ? task('t5', 'c/3') : current
    )
    expect(ids(filterTasks(moved, filters, fields))).toEqual(['t1', 't2'])
  })
})

describe('restrictField', () => {
  it('is the field itself with no filter', () => {
    expect(restrictField(letter, undefined)).toBe(letter)
  })

  it('hides the fixed columns a filter excludes, and the empty ones it keeps', () => {
    const filter = oneOf('letter', 'c', 'b')
    const shown = filterTasks(tasks, [filter], fields)
    expect(
      summary(
        groupBoard(shown, restrictField(letter, filter), undefined, 'vertical')
      )
    ).toEqual([['b', ['t2', 't5']]])
  })

  it('shows a task with several values only under the kept ones', () => {
    const filter = oneOf('tags', 'y')
    const shown = filterTasks(tasks, [filter], fields)
    expect(
      summary(
        groupBoard(shown, restrictField(tags, filter), undefined, 'vertical')
      )
    ).toEqual([['y', ['t2', 't4']]])
    // As sections too
    const columns = groupBoard(
      shown,
      letter,
      restrictField(tags, filter),
      'vertical'
    )
    expect(
      columns.map((column) =>
        column.sections?.map((section) => [section.group, ids(section.tasks)])
      )
    ).toEqual([[['y', ['t4']]], [['y', ['t2']]]])
  })

  it('keeps the field’s name, labels, marks and order', () => {
    const restricted = restrictField(letter, oneOf('letter', 'a', 'c'))
    expect(restricted.name).toBe('Letter')
    expect(restricted.label('a')).toBe('A')
    expect(restricted.mark?.('c')).toEqual({ kind: 'dot', color: 'bg-c' })
    expect('groups' in restricted && restricted.groups).toEqual(['c', 'a'])
    const open = restrictField(digit, oneOf('digit', '1', '3'))
    expect('compare' in open && ['1', '3'].sort(open.compare)).toEqual([
      '3',
      '1',
    ])
  })
})

describe('the filter list', () => {
  it('adds a filter at the end, and changes one in its place', () => {
    const filters = [oneOf<FieldId>('letter', 'a'), oneOf('digit', '1')]
    expect(setFilter(filters, oneOf('tags', 'x'))).toEqual([
      ...filters,
      oneOf('tags', 'x'),
    ])
    expect(setFilter(filters, oneOf('letter', 'b', 'c'))).toEqual([
      oneOf('letter', 'b', 'c'),
      oneOf('digit', '1'),
    ])
  })

  it('removes one filter by its field', () => {
    const filters = [oneOf<FieldId>('letter', 'a'), oneOf('digit', '1')]
    expect(removeFilter(filters, 'letter')).toEqual([oneOf('digit', '1')])
    expect(removeFilter(filters, 'tags')).toEqual(filters)
  })

  it('tells the same filters whatever their order, and any others apart', () => {
    const filters = [oneOf<FieldId>('letter', 'a', 'b'), oneOf('digit', '1')]
    expect(sameFilters(filters, filters)).toBe(true)
    expect(sameFilters([], [])).toBe(true)
    expect(
      sameFilters(filters, [oneOf('digit', '1'), oneOf('letter', 'b', 'a')])
    ).toBe(true)
    expect(sameFilters(filters, [])).toBe(false)
    expect(sameFilters([], filters)).toBe(false)
    expect(sameFilters(filters, [oneOf('letter', 'a', 'b')])).toBe(false)
    expect(
      sameFilters(filters, [oneOf('letter', 'a'), oneOf('digit', '1')])
    ).toBe(false)
    expect(
      sameFilters(filters, [oneOf('letter', 'a', 'c'), oneOf('digit', '1')])
    ).toBe(false)
    expect(
      sameFilters(filters, [oneOf('letter', 'a', 'b'), oneOf('tags', '1')])
    ).toBe(false)
  })

  it('offers only the fields with no filter yet, in order', () => {
    const all: FieldId[] = ['letter', 'digit', 'tags']
    expect(unfilteredFields(all, [])).toEqual(all)
    expect(unfilteredFields(all, [oneOf('digit', '1')])).toEqual([
      'letter',
      'tags',
    ])
  })
})

describe('filterChoices', () => {
  it('lists every fixed group, with or without tasks', () => {
    expect(filterChoices(letter, [], [])).toEqual(['c', 'a', 'b'])
  })

  it('lists the open-ended groups the tasks have, in the field’s order', () => {
    expect(filterChoices(digit, tasks, [])).toEqual(['3', '2', '1'])
    expect(filterChoices(tags, tasks, [])).toEqual(['-', 'x', 'y'])
  })

  it('keeps picked groups that no task has any more', () => {
    expect(filterChoices(digit, tasks, ['9', '2'])).toEqual([
      '9',
      '3',
      '2',
      '1',
    ])
  })

  it('puts picked groups in the choices’ order', () => {
    expect(inChoiceOrder(new Set(['1', '3']), ['3', '2', '1'])).toEqual([
      '3',
      '1',
    ])
    expect(inChoiceOrder(['z', '2', '3'], ['3', '2', '1'])).toEqual([
      '3',
      '2',
      'z',
    ])
  })
})

describe('describeCondition', () => {
  it('lists the kept groups by their labels', () => {
    expect(describeCondition(digit, oneOf('digit', '3', '1').condition)).toBe(
      '#3, #1'
    )
  })
})

// What holds for any field, made-up and real: each of its groups as a
// filter keeps exactly the tasks in that group, grouped under it alone
describe('every field', () => {
  const realTasks = [
    task('r1', 'a/1/x/y', 'to_do', '2026-11-02T10:00:00.000Z'),
    task('r2', 'b/2/y', 'finished', '2026-11-01T08:00:00.000Z'),
    {
      ...task('r3', 'c/3', 'in_progress', '2026-10-31T23:30:00.000Z'),
      draft: true,
    },
  ]
  const cases = [
    ...Object.entries(fields).map(([id, field]) => ({ id, field, tasks })),
    ...FILTER_FIELD_IDS.map((id) => ({
      id,
      field: FILTER_FIELDS[id],
      tasks: realTasks,
    })),
  ]
  for (const { id, field, tasks } of cases) {
    it(`filters by ${field.name}`, () => {
      for (const group of filterChoices(field, tasks, [])) {
        const filter = oneOf(id, group)
        const shown = filterTasks(tasks, [filter], { [id]: field })
        expect(ids(shown)).toEqual(
          ids(tasks.filter((task) => field.groupsOf(task).includes(group)))
        )
        const board = groupBoard(
          shown,
          restrictField(field, filter),
          undefined,
          'vertical'
        )
        // One column, the filter's group, or none if it has no tasks
        expect(summary(board)).toEqual(
          shown.length > 0 ? [[group, ids(shown)]] : []
        )
      }
    })
  }
})
