import type { CSSProperties } from 'react'
import { useCardSubtitle } from '@monorepo/web/src/boardLayout'
import { cardSubtitle, SUBTITLE_ITEMS } from '@monorepo/web/src/cardSubtitle'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'
import { isRootGesture } from '@monorepo/web/src/rootGesture'
import type { GestureKeys } from '@monorepo/web/src/rootGesture'
import type { CardMark } from '@monorepo/web/src/unblockedTasks'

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
// `mark` (the Graph's nodes only; the board passes none) is a glow around the
// card (`graphCardMark`): `unblocked`, a task that can be started now, in
// blue, or `finished`, in green. It's a shadow, so it takes no room (the card
// keeps its size, so the Graph's layout doesn't change). It's on an `after:`
// layer of its own, under the Graph's lines (a shadow on the card would be
// over them, hiding the arrowheads on the card's edge) and under every card,
// and it fades with its card when dimmed. Its size comes from
// `--card-glow-blur` and `--card-glow-spread`, set by the canvas for the zoom.
// Screen readers get it as part of the title button's name.
//
// A draft (`task.draft`: no copy of the task is on the project's final
// branch) has diagonal stripes in two tones of the card's colour as its
// background, wherever its card is shown (`.draft-card` in `index.css`;
// the user's decision), and "(draft)"
// in the title button's name. Only a background: the card's size, glow,
// tints and focus ring are the same.
export function TaskCard({
  task,
  mark,
  onOpen,
  onMakeRoot,
  style,
}: {
  task: ParsedProjectTask
  mark?: CardMark | undefined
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
      className={`relative rounded-xl bg-grouped-secondary px-4 py-3 select-none ${task.draft ? 'draft-card' : ''} before:pointer-events-none before:absolute before:inset-0 before:rounded-xl before:transition-colors hover:not-has-[button:not([data-task-card]):hover]:before:bg-fill-tertiary active:not-has-[button:not([data-task-card]):active]:before:bg-fill ${mark === undefined ? '' : `${GLOW_LAYER} ${MARK_GLOWS[mark]}`}`}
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
        {task.draft && <span className="sr-only"> (draft)</span>}
        {mark !== undefined && <span className="sr-only"> ({mark})</span>}
      </button>
      <TaskSubtitle task={task} />
    </li>
  )
}

const GLOW_LAYER =
  'after:pointer-events-none after:absolute after:inset-0 after:-z-10 after:rounded-xl'

// Each mark's glow, one shadow in two colours. Tailwind reads the classes
// from this text, so they stay written out in full.
const MARK_GLOWS: Readonly<Record<CardMark, string>> = {
  unblocked:
    'after:[box-shadow:0_0_var(--card-glow-blur)_var(--card-glow-spread)_var(--color-system-blue)]',
  finished:
    'after:[box-shadow:0_0_var(--card-glow-blur)_var(--card-glow-spread)_var(--color-system-green)]',
}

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
