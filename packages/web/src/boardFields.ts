import type { BoardFilter } from '@monorepo/web/src/boardFilters'
import { defineField } from '@monorepo/web/src/boardGrouping'
import type { BoardGrouping } from '@monorepo/web/src/boardGrouping'
import { TASK_STATUSES } from '@monorepo/web/src/projectSelectors'
import {
  statusDot,
  statusLabel,
  TASK_TYPES,
  typeIcon,
  typeLabel,
} from '@monorepo/web/src/taskStatus'

// The fields the board can group its columns and sections by, in the
// toolbar's order. This is the one place a field is defined: a new entry
// here is offered in both selectors and works with every other field, in
// both layouts (`boardGrouping.ts` has the rules a field follows).
export const BOARD_FIELDS = {
  status: defineField({
    name: 'Status',
    groupsOf: (task) => [task.content.status],
    // In the board's order (only the statuses with tasks are shown)
    groups: TASK_STATUSES,
    label: (status) => statusLabel[status],
    mark: (status) => ({ kind: 'dot', color: statusDot[status] }),
  }),
  day: defineField({
    name: 'Day',
    // The calendar day the task was last updated, in the viewer's time zone
    groupsOf: (task) => [localDay(task.content.updatedAt)],
    // Newest day first (at the top); days with no tasks get no group
    compare: (a, b) => (a < b ? 1 : a > b ? -1 : 0),
    // Side by side, oldest on the left and newest on the right (the user's
    // decision), the board starting scrolled to the right end
    reverseHorizontally: true,
    label: formatDay,
  }),
  type: defineField({
    name: 'Type',
    groupsOf: (task) => [task.content.type],
    // In a fixed order, like the statuses
    groups: TASK_TYPES,
    label: (type) => typeLabel[type],
    mark: (type) => ({ kind: 'icon', ...typeIcon[type] }),
  }),
  tag: defineField({
    name: 'Tag',
    // A task with several tags is in each of their groups; one with none
    // in a group of its own
    groupsOf: (task) =>
      task.content.tags.length > 0 ? task.content.tags : [NO_TAG],
    // Only the tags in use: alphabetical, "No tag" last
    compare: compareTags,
    label: (tag) => (tag === NO_TAG ? 'No tag' : tag),
  }),
}

// The Tag field's group for tasks with no tags. It has a space, so it can
// never be a tag (lowercase letters, digits and hyphens).
export const NO_TAG = 'no tag'

// Tags in text order (they're plain lowercase ASCII, so that's
// alphabetical in every locale), `NO_TAG` after all of them
function compareTags(a: string, b: string): number {
  if (a === b) return 0
  if (a === NO_TAG) return 1
  if (b === NO_TAG) return -1
  return a < b ? -1 : 1
}

export type BoardFieldId = keyof typeof BOARD_FIELDS

// Every field's id, in the toolbar's order
export const BOARD_FIELD_IDS = Object.keys(BOARD_FIELDS) as BoardFieldId[]

// The fields a board filter can be on, in the Filter button's order: every
// grouping field, then the ones offered only as filters, which the Columns
// and Sections selectors don't list. A new filter-only field is one entry
// here.
export const FILTER_FIELDS = {
  ...BOARD_FIELDS,
  draft: defineField({
    name: 'Draft',
    // Whether the task is a draft: no copy of it is on the project's final
    // branch (`selectFinalBranchTasks`)
    groupsOf: (task) => [task.draft ? 'yes' : 'no'],
    groups: ['yes', 'no'],
    label: (group) => (group === 'yes' ? 'Yes' : 'No'),
  }),
}

export type FilterFieldId = keyof typeof FILTER_FIELDS

// Every filter field's id, in the Filter button's order
export const FILTER_FIELD_IDS = Object.keys(FILTER_FIELDS) as FilterFieldId[]

// The filters a new board pane starts with, and what Reset goes back to
// (the user's decision): no drafts, so only the tasks on the final branch
export const DEFAULT_FILTERS: readonly BoardFilter<FilterFieldId>[] = [
  { field: 'draft', condition: { kind: 'oneOf', groups: ['no'] } },
]

// The board as it starts (and as it was before it could be changed):
// status columns, day sections
export const DEFAULT_GROUPING: BoardGrouping<BoardFieldId> = {
  columns: 'status',
  sections: 'day',
}

// The calendar day of an ISO time in the viewer's time zone, as
// `YYYY-MM-DD` (the dialog shows `updatedAt` in that time zone too), so
// text order is time order
export function localDay(iso: string): string {
  const date = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

// A `YYYY-MM-DD` day (`localDay`) as the viewer's locale writes it, with
// the year: "Oct 25, 2026" in English. Never "Today", so it doesn't go
// stale overnight.
export function formatDay(day: string): string {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number)
  return new Date(year, month - 1, date).toLocaleDateString(undefined, {
    dateStyle: 'medium',
  })
}

// An ISO time in the viewer's locale and time zone, with the time:
// "Oct 25, 2026, 12:15 PM" in English (the task dialog's `createdAt` and
// `updatedAt`, and a card's Created and Updated subtitle items)
export function formatTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}
