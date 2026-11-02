import type { GroupMark } from '@monorepo/web/src/boardGrouping'

// A group's mark (`GroupMark`), before its label: a coloured dot, `small`
// in the quieter section labels, or a 16px icon (the same size everywhere).
// Nothing for a field with no marks (`undefined`).
export function Mark({
  mark,
  small = false,
}: {
  mark: GroupMark | undefined
  small?: boolean
}) {
  if (mark === undefined) return null
  if (mark.kind === 'icon') {
    const Icon = mark.icon
    return <Icon className={`size-4 shrink-0 ${mark.color}`} />
  }
  return (
    <span
      className={`shrink-0 rounded-full ${small ? 'size-2' : 'size-2.5'} ${mark.color}`}
    />
  )
}
