import type { ComponentType } from 'react'
import type { BoardLayout } from '@monorepo/web/src/boardLayout'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'

// How the board breaks the tasks down: into columns by one field, and each
// column into sections by another (or not at all). Nothing here knows any
// field: the fields themselves are defined in `boardFields.ts`, and this
// code works the same for any of them, in any combination.

// A field the board can group by: which groups a task falls in, the
// groups' order and how a group is shown (the column header and the section
// label use the same `label` and `mark`). Define one with `defineField`.
export type BoardField<Group extends string = string> = {
  // The field's name in the toolbar's selectors
  name: string
  // The groups a task falls in: usually one; several for a field with
  // several values per task (each group then shows the card). Never none,
  // or the task isn't on the board: a field a task can have no value for
  // (e.g. areas) gives those tasks a group of their own ("No area").
  groupsOf: (task: ParsedProjectTask) => readonly Group[]
  // A group's name, in its column header and section label
  label: (group: Group) => string
  // The mark before the label, if any (`GroupMark`)
  mark?: (group: Group) => GroupMark
  // The groups' order (below) is top to bottom: sections, and columns in
  // the vertical layout. `true` puts columns side by side (the horizontal
  // layout) in the reverse order, for a field read like a timeline: later
  // days are higher, but further right. The board then starts scrolled to
  // the right end, so the first groups (the latest) are in view.
  reverseHorizontally?: boolean
} & (
  | {
      // A fixed set of groups, in order. As columns, every one of them is
      // shown, even with no tasks (it collapses on its own then)
      groups: readonly Group[]
    }
  | {
      // Open-ended groups: only those with tasks are shown, in this order
      compare: (a: Group, b: Group) => number
    }
)

// What sets a group apart at a glance, before its label: a coloured dot
// (the statuses) or a small icon (the types). Data, not markup, so any view
// can show a field's marks the same way: render it with the `Mark`
// component. `color` is a whole Tailwind class, so Tailwind sees it: a
// background (`bg-system-green`) for a dot, a text colour
// (`text-system-red`) for an icon, which draws in `currentColor`.
export type GroupMark =
  | { kind: 'dot'; color: string }
  | { kind: 'icon'; icon: GroupIcon; color: string }

// An icon component of `components/icons/`
export type GroupIcon = ComponentType<{ className?: string }>

// A field with its own group type (e.g. `TaskStatusDto`), as one the board
// can use with any other. The cast is safe: the board only passes a field
// the groups it got from that field's `groupsOf`, or its fixed `groups`.
export function defineField<Group extends string>(
  field: BoardField<Group>
): BoardField {
  return field as unknown as BoardField
}

// One group of tasks, in the order they were given
export type BoardGroup = {
  group: string
  tasks: readonly ParsedProjectTask[]
}

export type BoardColumn = BoardGroup & {
  // The same tasks by the sections' field: only groups with tasks, in that
  // field's order. `undefined` when the board has no sections.
  sections: readonly BoardGroup[] | undefined
}

// Groups `tasks` into columns by `columns`, and each column into sections
// by `sections` (if any), with the columns in their order for `layout`
// (`reverseHorizontally`). Tasks keep their given order inside every
// column and section (the board passes them newest `updatedAt` first, then
// by id). Columns of a field with fixed groups include the empty ones;
// sections never do.
export function groupBoard(
  tasks: readonly ParsedProjectTask[],
  columns: BoardField,
  sections: BoardField | undefined,
  layout: BoardLayout
): readonly BoardColumn[] {
  const board = groupTasks(tasks, columns, true).map((column) => ({
    ...column,
    sections:
      sections === undefined
        ? undefined
        : groupTasks(column.tasks, sections, false),
  }))
  return layout === 'horizontal' && columns.reverseHorizontally === true
    ? board.reverse()
    : board
}

function groupTasks(
  tasks: readonly ParsedProjectTask[],
  field: BoardField,
  keepEmpty: boolean
): BoardGroup[] {
  const byGroup = new Map<string, ParsedProjectTask[]>()
  if (keepEmpty && 'groups' in field) {
    for (const group of field.groups) byGroup.set(group, [])
  }
  for (const task of tasks) {
    // A set: a task is in a group once, even if listed twice
    for (const group of new Set(field.groupsOf(task))) {
      const list = byGroup.get(group)
      if (list === undefined) byGroup.set(group, [task])
      else list.push(task)
    }
  }
  return [...byGroup]
    .map(([group, tasks]) => ({ group, tasks }))
    .sort((a, b) => compareGroups(field, a.group, b.group))
}

function compareGroups(field: BoardField, a: string, b: string): number {
  if ('compare' in field) return field.compare(a, b)
  // In the fixed order; a group the list lacks (not expected) goes last
  const rank = (group: string) => {
    const index = field.groups.indexOf(group)
    return index === -1 ? field.groups.length : index
  }
  return rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0)
}

// What the board is grouped by: the columns' field, and the sections'
// field or `null` for no sections. Never the same field twice.
export type BoardGrouping<Id extends string = string> = {
  columns: Id
  sections: Id | null
}

// The grouping after choosing `field` for the columns. Choosing the
// sections' field swaps the two (the user's decision), so the same field
// is never used twice.
export function chooseColumns<Id extends string>(
  grouping: BoardGrouping<Id>,
  field: Id
): BoardGrouping<Id> {
  if (field === grouping.columns) return grouping
  return field === grouping.sections
    ? { columns: field, sections: grouping.columns }
    : { ...grouping, columns: field }
}

// The grouping after choosing `field` (or `null`, none) for the sections.
// The columns' field can't be chosen (it's disabled in the toolbar): then
// nothing changes.
export function chooseSections<Id extends string>(
  grouping: BoardGrouping<Id>,
  field: Id | null
): BoardGrouping<Id> {
  if (field === grouping.columns || field === grouping.sections) {
    return grouping
  }
  return { ...grouping, sections: field }
}
