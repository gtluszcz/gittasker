// The board columns a pane has closed with their chevrons. A column is
// open until its chevron closes it, and closed until its chevron opens it
// again: nothing else opens or closes a column (the user's decision).
//
// Kept per field and group (`columnKey`), so each field's columns keep
// their own, and a column that disappears (its last task left) and comes
// back, or a switch of layout, keeps its state. For the project it was set
// on, like the filters: another project starts with every column open.
// Part of the board pane's state (`BoardPaneState`): a split copies it,
// and it's never stored, so a new pane or a reload starts all open.
export type ClosedColumns = {
  projectId: string
  // Column keys (`columnKey`), in the order they were closed
  columns: readonly string[]
}

// A column's key: the field the columns group by, and its group. A field
// id has no `:`, so two keys never clash, whatever the group.
export function columnKey(fieldId: string, group: string): string {
  return `${fieldId}:${group}`
}

// The keys of the columns closed in `projectId`
export function closedIn(
  closed: ClosedColumns | undefined,
  projectId: string
): ReadonlySet<string> {
  return new Set(closed?.projectId === projectId ? closed.columns : [])
}

// The closed columns after a click on the chevron of column `key` in
// `projectId`: closes it if open, opens it if closed. Columns closed in
// another project are dropped.
export function toggleColumn(
  closed: ClosedColumns | undefined,
  projectId: string,
  key: string
): ClosedColumns {
  const columns = closed?.projectId === projectId ? closed.columns : []
  return {
    projectId,
    columns: columns.includes(key)
      ? columns.filter((column) => column !== key)
      : [...columns, key],
  }
}
