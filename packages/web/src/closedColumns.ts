// The board columns a pane has closed with their chevrons. A column is
// open until its chevron closes it, and closed until its chevron opens it
// again: nothing else opens or closes a column (the user's decision).
//
// Kept per field and group (`columnKey`), so each field's columns keep
// their own, and a column that disappears (its last task left) and comes
// back, or a switch of layout, keeps its state. Part of the board pane's
// state (`BoardPaneState`): a split copies it, and it's saved with the
// project's dashboard setup. Column keys, in the order they were closed.
export type ClosedColumns = readonly string[]

// A column's key: the field the columns group by, and its group. A field
// id has no `:`, so two keys never clash, whatever the group.
export function columnKey(fieldId: string, group: string): string {
  return `${fieldId}:${group}`
}

// The closed columns after a click on the chevron of column `key`: closes
// it if open, opens it if closed
export function toggleColumn(
  closed: ClosedColumns,
  key: string
): ClosedColumns {
  return closed.includes(key)
    ? closed.filter((column) => column !== key)
    : [...closed, key]
}
