import type { CSSProperties } from 'react'
import { useCardSubtitle } from '@monorepo/web/src/boardLayout'
import { cardSubtitle, SUBTITLE_ITEMS } from '@monorepo/web/src/cardSubtitle'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'
import { isRootGesture } from '@monorepo/web/src/rootGesture'
import type { GestureKeys } from '@monorepo/web/src/rootGesture'

// A task's card, as the board shows it in its columns and the Graph view
// as a node: the title and, under it, the subtitle items chosen with the
// pane's eye button. One component, so the two look exactly alike.

// A card opens the task dialog when clicked. It can't be one button, since
// its subtitle has buttons of its own (the id copies it) and a button
// can't hold buttons. So the title is the card's button, the one the
// keyboard and screen readers use (it's named by the title), and a click
// anywhere else on the card opens the dialog too, except on the subtitle's
// buttons (a mouse convenience, the "redundant click" card pattern). The
// title button draws the card's focus ring around the whole card (an
// inset `after:` overlay that lets clicks through; the horizontal
// layout's columns clip what sticks out). `data-task-card` finds it again
// to give it the focus back when the dialog closes. The hover and pressed
// tints are an overlay (`before:`) over the card's own background, left
// off while the pointer is on one of the subtitle's buttons, which have
// their own. `style` places it, for a card that isn't in a column's flow
// (a Graph node); it's never needed to change how a card looks.
//
// `onMakeRoot` (the Graph's nodes only; the board passes none) is the
// Graph's gesture (`rootGesture.ts`): Shift + a click anywhere on the
// card, its buttons included (caught before them, so the id isn't copied
// and the dialog doesn't open), or Shift + Enter on the title button. The
// browser does nothing else with it: no text selected, no focus moved.
//
// `unblocked` (the Graph's nodes only; the board passes none) is the mark of
// a task that can be started now (`findUnblockedTasks`): a border in the
// label colour, black or white with the theme. It's an inset shadow, so it
// takes no room (the card keeps its size, so the Graph's layout doesn't
// change) and covers no arrowhead on the card's edge; the focus ring is
// drawn over it. Its width comes from `--unblocked-border`, set by the canvas
// for the zoom. Screen readers get it as part of the title button's name.
//
// `tinted` (the Graph's nodes only; the board passes none) is the mark of a
// finished task (`isTintedInGraph`): a green wash over the card. It replaces
// the card's background with an opaque colour, so the arrows stay hidden
// behind the card, and the hover and pressed tints still go over it. It takes
// no room either. Screen readers get it in the title button's name, like the
// border.
export function TaskCard({
  task,
  unblocked = false,
  tinted = false,
  onOpen,
  onMakeRoot,
  style,
}: {
  task: ParsedProjectTask
  unblocked?: boolean | undefined
  tinted?: boolean | undefined
  onOpen: (taskId: string) => void
  onMakeRoot?: ((taskId: string) => void) | undefined
  style?: CSSProperties | undefined
}) {
  const open = () => {
    onOpen(task.task.id)
  }
  const isGesture = (keys: GestureKeys) =>
    onMakeRoot !== undefined && isRootGesture(keys)
  return (
    <li
      onMouseDown={(event) => {
        // Shift + mouse down would extend the page's text selection
        if (isGesture(event)) event.preventDefault()
      }}
      onClickCapture={(event) => {
        if (!isGesture(event)) return
        event.preventDefault()
        event.stopPropagation()
        onMakeRoot?.(task.task.id)
      }}
      onClick={(event) => {
        // The title button opens it itself, the others do something else
        if (event.target instanceof Element && event.target.closest('button'))
          return
        open()
      }}
      style={style}
      className={`relative rounded-xl ${tinted ? FINISHED_TINT : 'bg-grouped-secondary'} px-4 py-3 select-none before:pointer-events-none before:absolute before:inset-0 before:rounded-xl before:transition-colors hover:not-has-[button:not([data-task-card]):hover]:before:bg-fill-tertiary active:not-has-[button:not([data-task-card]):active]:before:bg-fill ${unblocked ? UNBLOCKED_MARK : ''}`}
    >
      <button
        type="button"
        data-task-card={task.task.id}
        onClick={open}
        onKeyDown={(event) => {
          // Instead of the click Enter makes, which opens the dialog
          if (event.key !== 'Enter' || !isGesture(event)) return
          event.preventDefault()
          onMakeRoot?.(task.task.id)
        }}
        className="block w-full text-left text-[15px] leading-snug text-label outline-none after:pointer-events-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-system-blue"
      >
        {task.content.title}
        {unblocked && <span className="sr-only"> (unblocked)</span>}
        {tinted && <span className="sr-only"> (finished)</span>}
      </button>
      <TaskSubtitle task={task} />
    </li>
  )
}

const UNBLOCKED_MARK =
  '[box-shadow:inset_0_0_0_var(--unblocked-border)_var(--color-label)]'

// How much green is in the tint is the one percentage here. Tailwind reads
// the class from this text, so it has to stay written out in full.
const FINISHED_TINT =
  'bg-[color-mix(in_srgb,var(--color-system-green)_10%,var(--color-grouped-secondary))]'

// The card of a task in a pane (on its board, or in its graph), if it's
// there
export function taskCard(
  pane: HTMLElement | null,
  taskId: string
): HTMLElement | null | undefined {
  return pane?.querySelector<HTMLElement>(
    `[data-task-card="${CSS.escape(taskId)}"]`
  )
}

// A task card's subtitle: the items chosen with the pane's eye button
// that the task has a value for (`cardSubtitle`), or nothing at all. The
// `start` items never get cut short: they wrap onto more lines when the
// card is too narrow for them. The `end` items (the worktree) sit on the
// right and take what's left, cut short when it's not enough; the grid
// keeps them at least 3rem wide.
function TaskSubtitle({ task }: { task: ParsedProjectTask }) {
  const { subtitle } = useCardSubtitle()
  const shown = cardSubtitle(task, subtitle)
  if (shown === undefined) return null
  const startItems = (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
      {shown.start.map(({ id, value }) => (
        <span key={id} className="flex items-center whitespace-nowrap">
          {SUBTITLE_ITEMS[id].render(value)}
        </span>
      ))}
    </span>
  )
  return (
    <span className="mt-1 block text-xs text-label-secondary">
      {shown.end.length === 0 ? (
        startItems
      ) : (
        <span className="grid grid-cols-[auto_minmax(3rem,1fr)] items-start gap-3">
          {startItems}
          <span className="flex min-w-0 justify-end gap-2">
            {shown.end.map(({ id, value }) => (
              <span key={id} className="min-w-0 truncate">
                {SUBTITLE_ITEMS[id].render(value)}
              </span>
            ))}
          </span>
        </span>
      )}
    </span>
  )
}
