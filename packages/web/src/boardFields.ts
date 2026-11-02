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
    // All five, always, in the board's order: an empty status column
    // collapses to a strip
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
    // All three, always, like the statuses
    groups: TASK_TYPES,
    label: (type) => typeLabel[type],
    mark: (type) => ({ kind: 'icon', ...typeIcon[type] }),
  }),
  // TEMPORARY, to show that filters need no change for a new field
  area: defineField({
    name: 'Area',
    // Several per task; tasks with none get a group of their own
    groupsOf: (task) =>
      task.content.areas.length > 0 ? task.content.areas : [NO_AREA],
    compare: (a, b) =>
      Number(a === NO_AREA) - Number(b === NO_AREA) || (a < b ? -1 : 1),
    label: (area) => (area === NO_AREA ? 'No area' : area),
  }),
}

const NO_AREA = ' none'

export type BoardFieldId = keyof typeof BOARD_FIELDS

// Every field's id, in the toolbar's order
export const BOARD_FIELD_IDS = Object.keys(BOARD_FIELDS) as BoardFieldId[]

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
