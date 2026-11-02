import type { ReactNode } from 'react'
import {
  BOARD_FIELDS,
  formatDay,
  formatTime,
  localDay,
} from '@monorepo/web/src/boardFields'
import { Mark } from '@monorepo/web/src/components/Mark'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'
import { folderName } from '@monorepo/web/src/projectsQuery'

// What a task card can show under its title. The eye button of the board
// toolbar picks which items are on; the cards and that button's menu both
// work from `SUBTITLE_ITEMS`, so an item is defined once, below.

// One item of a card's subtitle. Define one with `defineSubtitleItem`.
export type SubtitleItem<Value = unknown> = {
  // Its name in the eye button's menu
  name: string
  // The task's value for it, or `undefined` when the task has none (no
  // PR, no areas): the card then leaves the item out
  valueOf: (task: ParsedProjectTask) => Value | undefined
  // How a card draws the value, in the subtitle's small, quiet text. A
  // value shown shortened or as an icon gives the whole on hover (`title`)
  // and to screen readers.
  render: (value: Value) => ReactNode
  // `start`: left to right after one another, in `SUBTITLE_ITEMS`' order,
  // never cut short (they wrap onto more lines when the card is narrow).
  // `end`: on the right of the subtitle, the part that's cut short when
  // there's no room.
  place: 'start' | 'end'
}

// An item with its own value type, as one the card can draw with the
// others. The cast is safe: a card only passes `render` the value it got
// from the same item's `valueOf`.
export function defineSubtitleItem<Value>(
  item: SubtitleItem<Value>
): SubtitleItem {
  return item as unknown as SubtitleItem
}

// A task's time (`createdAt`, `updatedAt`) on a card: the day in the
// viewer's locale and time zone, as the Day groups write it; on hover,
// which time it is and the time of day too ("Created Oct 25, 2026, 12:15
// PM"), since the two look alike
function TaskTime({ what, iso }: { what: string; iso: string }) {
  return (
    <time dateTime={iso} title={`${what} ${formatTime(iso)}`}>
      {formatDay(localDay(iso))}
    </time>
  )
}

// How many of the id's characters a card shows (the full id on hover and
// in the task dialog)
const SHORT_ID_LENGTH = 8

// Every subtitle item, in the order they're shown, on the card and in the
// eye button's menu. This is the one place an item is defined: a new entry
// here is offered in the menu and drawn on the cards. Where an item matches
// a field the board groups by (status, type), it uses that field's label
// and mark (`BOARD_FIELDS`).
export const SUBTITLE_ITEMS = {
  type: defineSubtitleItem({
    name: 'Type',
    valueOf: (task) => task.content.type,
    // Only the icon, the type's name on hover and for screen readers
    render: (type) => (
      <span title={BOARD_FIELDS.type.label(type)} className="flex">
        <Mark mark={BOARD_FIELDS.type.mark?.(type)} />
        <span className="sr-only">{BOARD_FIELDS.type.label(type)}</span>
      </span>
    ),
    place: 'start',
  }),
  id: defineSubtitleItem({
    name: 'Id',
    valueOf: (task) => task.task.id,
    render: (id) => (
      <span className="font-mono" title={id}>
        {id.slice(0, SHORT_ID_LENGTH)}
      </span>
    ),
    place: 'start',
  }),
  status: defineSubtitleItem({
    name: 'Status',
    valueOf: (task) => task.content.status,
    render: (status) => (
      <span className="flex items-center gap-1">
        <Mark mark={BOARD_FIELDS.status.mark?.(status)} small />
        {BOARD_FIELDS.status.label(status)}
      </span>
    ),
    place: 'start',
  }),
  created: defineSubtitleItem({
    name: 'Created',
    // Tasks from before format version 6 all have the migration constant
    // (`GITTASKER_FIRST_COMMIT_AT`), so they all show the same day
    valueOf: (task) => task.content.createdAt,
    render: (createdAt) => <TaskTime what="Created" iso={createdAt} />,
    place: 'start',
  }),
  updated: defineSubtitleItem({
    name: 'Updated',
    valueOf: (task) => task.content.updatedAt,
    render: (updatedAt) => <TaskTime what="Updated" iso={updatedAt} />,
    place: 'start',
  }),
  pr: defineSubtitleItem({
    name: 'PR',
    valueOf: (task) => task.content.pr ?? undefined,
    // Plain text: the card is a button, so it can't hold the link (the
    // task dialog has it)
    render: (pr) => <span title={`Pull request #${String(pr)}`}>#{pr}</span>,
    place: 'start',
  }),
  areas: defineSubtitleItem({
    name: 'Areas',
    valueOf: (task) =>
      task.content.areas.length > 0 ? task.content.areas : undefined,
    render: (areas) => (
      <span title={`Areas: ${areas.join(', ')}`}>{areas.join(', ')}</span>
    ),
    place: 'start',
  }),
  worktree: defineSubtitleItem({
    name: 'Worktree',
    // The worktree the shown copy came from: its folder's name, the full
    // path on hover
    valueOf: (task) => task.worktreePath,
    render: (path) => <span title={path}>{folderName(path)}</span>,
    place: 'end',
  }),
}

export type SubtitleItemId = keyof typeof SUBTITLE_ITEMS

// Every item's id, in the card's order
export const SUBTITLE_ITEM_IDS = Object.keys(SUBTITLE_ITEMS) as SubtitleItemId[]

// The subtitle as it starts (and as it was before it could be chosen):
// the type's icon and the short id, the worktree on the right
export const DEFAULT_SUBTITLE: readonly SubtitleItemId[] = [
  'type',
  'id',
  'worktree',
]

// An item a card shows, with the task's value for it
export type ShownSubtitleItem = { id: SubtitleItemId; value: unknown }

// What a task's card shows under its title, of the `chosen` items: those
// the task has a value for, in `SUBTITLE_ITEMS`' order (whatever the order
// of `chosen`), split by `place`. `undefined` when that leaves nothing, so
// the card shows just its title, with no empty line.
export function cardSubtitle(
  task: ParsedProjectTask,
  chosen: readonly SubtitleItemId[]
): { start: ShownSubtitleItem[]; end: ShownSubtitleItem[] } | undefined {
  const start: ShownSubtitleItem[] = []
  const end: ShownSubtitleItem[] = []
  for (const id of SUBTITLE_ITEM_IDS) {
    if (!chosen.includes(id)) continue
    const item = SUBTITLE_ITEMS[id]
    const value = item.valueOf(task)
    if (value === undefined) continue
    ;(item.place === 'start' ? start : end).push({ id, value })
  }
  return start.length === 0 && end.length === 0 ? undefined : { start, end }
}
