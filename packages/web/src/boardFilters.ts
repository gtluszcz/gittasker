import type { BoardField } from '@monorepo/web/src/boardGrouping'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'

// Narrowing the board down to the tasks that match some filters. Like the
// grouping (`boardGrouping.ts`), nothing here knows any field: a filter's
// dimension is a field (`BoardField`, defined once in `boardFields.ts`),
// and its values are that field's groups. So every field the board can
// group by can be filtered on, with no code of its own, and the toolbar
// offers whichever fields it's given: `FILTER_FIELDS` (`boardFields.ts`),
// the grouping fields plus the ones offered only as filters, which are
// kept out of the grouping selectors.

// What a filter keeps of its field's groups. One kind for now: the groups
// picked from a list. Another way to pick (e.g. a date range for a field
// of days, `{ kind: 'range'; from; to }`, compared with the field's
// `compare`) would be one more member here: `accepts` and
// `describeCondition` would then switch on `kind`, and the toolbar's
// filter editor (`BoardFilters`) would get its picker and chip text.
export type FilterCondition = {
  kind: 'oneOf'
  // At least one, in the field's order
  groups: readonly string[]
}

// One filter: a field (its id) and what it keeps. The board has at most
// one per field.
export type BoardFilter<Id extends string = string> = {
  field: Id
  condition: FilterCondition
}

// The fields filters can name, by id
export type FilterFields<Id extends string = string> = Readonly<
  Record<Id, BoardField>
>

// Whether `condition` keeps the group `group`
export function accepts(condition: FilterCondition, group: string): boolean {
  return condition.groups.includes(group)
}

// Whether `task` matches `filter`: one of its groups in the filter's field
// is kept (so the values of one filter are OR'ed)
function matches(
  task: ParsedProjectTask,
  field: BoardField,
  condition: FilterCondition
): boolean {
  return field.groupsOf(task).some((group) => accepts(condition, group))
}

// The tasks that match every filter (filters are AND'ed), in their order
export function filterTasks<Id extends string>(
  tasks: readonly ParsedProjectTask[],
  filters: readonly BoardFilter<Id>[],
  fields: FilterFields<Id>
): readonly ParsedProjectTask[] {
  if (filters.length === 0) return tasks
  return tasks.filter((task) =>
    filters.every((filter) =>
      matches(task, fields[filter.field], filter.condition)
    )
  )
}

// `field` as the board groups by it under `filter` (if any): only the
// groups the filter keeps. Its fixed groups lose the others, so a column
// the filter excludes isn't shown (not even empty), and a task with
// several groups shows only under the kept ones. Every task that matches
// the filter still has a group. The same object without a filter, so a
// memoized board doesn't regroup.
export function restrictField(
  field: BoardField,
  filter: BoardFilter | undefined
): BoardField {
  if (filter === undefined) return field
  const { condition } = filter
  const kept = (group: string) => accepts(condition, group)
  const groupsOf = (task: ParsedProjectTask) =>
    field.groupsOf(task).filter(kept)
  return 'groups' in field
    ? { ...field, groupsOf, groups: field.groups.filter(kept) }
    : { ...field, groupsOf }
}

// The filter on the field `id`, if there's one
export function filterOf<Id extends string>(
  filters: readonly BoardFilter<Id>[],
  id: Id
): BoardFilter<Id> | undefined {
  return filters.find((filter) => filter.field === id)
}

// Whether `a` and `b` filter the same way: the same fields, each keeping
// the same groups, in any order (the board's Reset is offered when its
// filters aren't the ones it starts with)
export function sameFilters(
  a: readonly BoardFilter[],
  b: readonly BoardFilter[]
): boolean {
  if (a.length !== b.length) return false
  return a.every((filter) => {
    const other = filterOf(b, filter.field)
    if (other === undefined) return false
    const groups = filter.condition.groups
    const otherGroups = other.condition.groups
    return (
      groups.length === otherGroups.length &&
      groups.every((group) => otherGroups.includes(group))
    )
  })
}

// The filters after adding `filter`, or changing the one on its field (in
// its place, so a chip doesn't move when it's edited)
export function setFilter<Id extends string>(
  filters: readonly BoardFilter<Id>[],
  filter: BoardFilter<Id>
): readonly BoardFilter<Id>[] {
  return filterOf(filters, filter.field) === undefined
    ? [...filters, filter]
    : filters.map((current) =>
        current.field === filter.field ? filter : current
      )
}

// The filters without the one on the field `id`
export function removeFilter<Id extends string>(
  filters: readonly BoardFilter<Id>[],
  id: Id
): readonly BoardFilter<Id>[] {
  return filters.filter((filter) => filter.field !== id)
}

// The fields of `ids` with no filter yet, in that order: those a new
// filter can be on (one filter per field)
export function unfilteredFields<Id extends string>(
  ids: readonly Id[],
  filters: readonly BoardFilter<Id>[]
): readonly Id[] {
  return ids.filter((id) => filterOf(filters, id) === undefined)
}

// The groups a filter on `field` can pick from, in the field's order:
// all of a field's fixed groups; for open-ended groups, those `tasks` have
// (e.g. only days with tasks), plus the `picked` ones, so a group whose
// last task changed can still be unpicked.
export function filterChoices(
  field: BoardField,
  tasks: readonly ParsedProjectTask[],
  picked: readonly string[]
): readonly string[] {
  if ('groups' in field) return field.groups
  const groups = new Set(picked)
  for (const task of tasks) {
    for (const group of field.groupsOf(task)) groups.add(group)
  }
  return [...groups].sort(field.compare)
}

// `groups` in the order `filterChoices` lists them (`choices`), as a
// filter keeps them; groups that aren't there go last
export function inChoiceOrder(
  groups: Iterable<string>,
  choices: readonly string[]
): readonly string[] {
  const rank = (group: string) => {
    const index = choices.indexOf(group)
    return index === -1 ? choices.length : index
  }
  return [...groups].sort((a, b) => rank(a) - rank(b))
}

// A filter's condition as text, after its field's name on a chip and in
// its tooltip: the kept groups' labels, e.g. "To do, In progress"
export function describeCondition(
  field: BoardField,
  condition: FilterCondition
): string {
  return condition.groups.map((group) => field.label(group)).join(', ')
}
