import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { TaskStatusDto } from '@monorepo/server/src/messages'
import { useBoardLayout } from '@monorepo/web/src/boardLayout'
import type { BoardLayout } from '@monorepo/web/src/boardLayout'
import { BoardToolbar } from '@monorepo/web/src/components/BoardToolbar'
import { Chevron } from '@monorepo/web/src/components/icons/Chevron'
import { LockFill } from '@monorepo/web/src/components/icons/LockFill'
import { TaskDialog } from '@monorepo/web/src/components/TaskDialog'
import { ProjectNotFound } from '@monorepo/web/src/pages/NotFound'
import {
  selectBoard,
  selectBoardTasksById,
} from '@monorepo/web/src/projectSelectors'
import type {
  Board as BoardData,
  BoardDay,
  BrokenProjectTask,
  ParsedProjectTask,
} from '@monorepo/web/src/projectSelectors'
import { folderName } from '@monorepo/web/src/projectsQuery'
import type { ConnectionStatus } from '@monorepo/web/src/projectStore'
import { statusDot, statusLabel } from '@monorepo/web/src/taskStatus'
import { useProject, useProjectSelector } from '@monorepo/web/src/useProject'

const connectionLabel: Record<ConnectionStatus, string> = {
  connecting: 'Connecting…',
  open: 'Connected',
  closed: 'Disconnected, retrying…',
  failed: 'Disconnected',
}

const connectionDot: Record<ConnectionStatus, string> = {
  connecting: 'bg-system-orange',
  open: 'bg-system-green',
  closed: 'bg-system-orange',
  failed: 'bg-system-red',
}

// `/projects/$projectId`. The route's loader has waited for the first
// snapshot; from here on the store's live state is shown: one board for the
// whole project, each task once (its newest copy, `selectBoard`).
export function Dashboard() {
  const { project, status, error } = useProject()
  const board = useProjectSelector(selectBoard)
  const tasksById = useProjectSelector(selectBoardTasksById)
  // The task shown in the dialog, and the card that opened it (where the
  // focus goes back to). Only the id: the task itself is read live, so the
  // dialog follows edits to its file, and closes if it leaves the board.
  // React state only, never stored or put in the URL (the user's default).
  const [openTask, setOpenTask] = useState<
    { id: string; openedFrom: string } | undefined
  >(undefined)
  const onOpenTask = useCallback((id: string) => {
    setOpenTask({ id, openedFrom: id })
  }, [])

  // After a reconnect, the server may no longer know the project
  if (error?.isNotFound) return <ProjectNotFound />
  if (project === undefined) return null

  return (
    <main className="flex min-h-screen flex-col px-6 py-5">
      <Link
        to="/"
        className="self-start text-[15px] text-system-blue hover:opacity-70"
      >
        ‹ Projects
      </Link>
      {/* The status sits right after the name, not on the right: the theme
          picker (`Root`) is fixed in the top right corner */}
      <header className="mt-1 mb-5 flex items-baseline gap-4">
        <h1 className="truncate text-3xl font-bold tracking-tight">
          {project.name}
        </h1>
        <span className="flex shrink-0 items-center gap-1.5 text-[13px] text-label-secondary">
          <span className={`size-2 rounded-full ${connectionDot[status]}`} />
          {connectionLabel[status]}
        </span>
      </header>
      <BoardToolbar />
      {error !== undefined && (
        <p className="mb-5 text-[13px] text-system-red">{error.message}</p>
      )}

      {board.broken.length > 0 && <BrokenTasks tasks={board.broken} />}

      {/* Keyed by project: the columns' hand settings start over for
          another project */}
      <Board key={project.id} columns={board.columns} onOpenTask={onOpenTask} />

      <TaskDialog
        task={openTask && tasksById.get(openTask.id)}
        tasksById={tasksById}
        githubUrl={project.githubUrl}
        onShow={(id) => {
          setOpenTask((current) => current && { ...current, id })
        }}
        onClose={() => {
          // The dialog gives the focus back to what had it before, but a
          // click doesn't focus a button in Safari, so the card is focused
          // here (if it's still on the board)
          if (openTask !== undefined) taskCard(openTask.openedFrom)?.focus()
          setOpenTask(undefined)
        }}
      />
    </main>
  )
}

// The columns, in the layout chosen in the board toolbar: side by side
// (horizontal) or stacked (vertical). An empty column collapses to a strip
// on its own (narrow, or short when vertical), and expands again when a
// task arrives. Its chevron sets it by hand instead, and a hand setting
// sticks while the page is open, in both layouts, shown by a lock next to
// the chevron; the lock's click makes the column automatic again. Not saved
// anywhere (the user's rule): React state, gone on reload or another
// project.
function Board({
  columns,
  onOpenTask,
}: {
  columns: BoardData['columns']
  onOpenTask: (taskId: string) => void
}) {
  const { layout } = useBoardLayout()
  const [collapsedByHand, setCollapsedByHand] = useState<
    // `undefined`: automatic (never set, or unlocked)
    Partial<Record<TaskStatusDto, boolean | undefined>>
  >({})
  // The column whose chevron or lock was just clicked: the chevron of its
  // visible state gets the focus, since the clicked button is hidden now
  // (or, for a lock that changed nothing, is about to fade out). `request`
  // counts the clicks, so every click asks again. Only in the layout it was
  // clicked in: after a switch, the focus stays on the switcher.
  const [focus, setFocus] = useState<
    { status: TaskStatusDto; layout: BoardLayout; request: number } | undefined
  >(undefined)
  const requestFocus = (status: TaskStatusDto) => {
    setFocus((current) => ({
      status,
      layout,
      request: (current?.request ?? 0) + 1,
    }))
  }

  return (
    <div
      className={
        layout === 'horizontal'
          ? // Five columns don't fit a narrow window: the board scrolls
            // sideways instead of squeezing the cards. `-mt-1 pt-1`: room
            // for the columns' `-mt-1` (see `Column`) inside the scroller
            '-mx-6 -mt-1 flex flex-1 gap-4 overflow-x-auto px-6 pt-1 pb-4'
          : // Full width, one under the other: the page scrolls down
            'flex flex-col gap-4 pb-4'
      }
    >
      {columns.map(({ status, tasks, days }) => {
        const byHand = collapsedByHand[status]
        const collapsed = byHand ?? tasks.length === 0
        const props = {
          status,
          tasks,
          days,
          collapsed,
          byHand: byHand !== undefined,
          onOpenTask,
          focusRequest:
            focus?.status === status && focus.layout === layout
              ? focus.request
              : undefined,
          onToggle: () => {
            setCollapsedByHand((current) => ({
              ...current,
              [status]: !collapsed,
            }))
            requestFocus(status)
          },
          onUnlock: () => {
            setCollapsedByHand((current) => ({
              ...current,
              [status]: undefined,
            }))
            requestFocus(status)
          },
        }
        // Keyed by layout too: a switch mounts new columns, so it jumps
        // instead of animating from one layout's sizes to the other's
        return layout === 'horizontal' ? (
          <Column key={`horizontal-${status}`} {...props} />
        ) : (
          <VerticalColumn key={`vertical-${status}`} {...props} />
        )
      })}
    </div>
  )
}

type ColumnProps = {
  status: TaskStatusDto
  tasks: readonly ParsedProjectTask[]
  // The same tasks grouped by the day they were updated
  days: readonly BoardDay[]
  collapsed: boolean
  // Set by hand (the chevron), not automatic: the lock shows
  byHand: boolean
  focusRequest: number | undefined
  onToggle: () => void
  onUnlock: () => void
  onOpenTask: (taskId: string) => void
}

// Moves the focus to the chevron that's shown after a chevron or lock
// click, since the clicked button is hidden now. Once per request: not
// again when the column changes on its own later, nor for the request a
// column was mounted with (a layout switch back).
function useChevronFocus(focusRequest: number | undefined, collapsed: boolean) {
  const collapseButton = useRef<HTMLButtonElement>(null)
  const expandButton = useRef<HTMLButtonElement>(null)
  const handled = useRef(focusRequest)

  useEffect(() => {
    if (focusRequest === undefined || focusRequest === handled.current) return
    handled.current = focusRequest
    ;(collapsed ? expandButton : collapseButton).current?.focus()
  }, [focusRequest, collapsed])

  return { collapseButton, expandButton }
}

// The lock next to a column's chevron: shown only while the column is set
// by hand, and a click makes it automatic again. Always rendered: its slot
// grows from nothing along `axis` (a grid track animating `0fr` to `1fr`),
// pushing what follows right (`x`, a row) or down (`y`, the sideways
// strip), while the icon fades and scales in; hiding it reverses that.
// Hidden, it's `inert`: out of the tab order and the accessibility tree.
function UnlockButton({
  label,
  byHand,
  onUnlock,
  axis,
}: {
  label: string
  byHand: boolean
  onUnlock: () => void
  axis: 'x' | 'y'
}) {
  const name = `Unlock ${label} (back to automatic)`
  return (
    <div
      inert={!byHand}
      className={`grid transition-[grid-template-columns,grid-template-rows,margin] duration-200 ease-in-out motion-reduce:transition-none ${lockSlot[axis][byHand ? 'shown' : 'hidden']}`}
    >
      {/* Clips the button while the track is smaller than it. `p-0.5`
          leaves room for the focus ring, and `-m-0.5` takes it back, so the
          hidden slot still takes no space */}
      <div className="-m-0.5 min-h-0 min-w-0 overflow-hidden p-0.5">
        <button
          type="button"
          aria-label={name}
          title={name}
          onClick={onUnlock}
          className={`flex rounded-md transition-[opacity,scale] duration-200 ease-in-out hover:bg-fill-tertiary focus-visible:outline-2 focus-visible:outline-system-blue motion-reduce:transition-none ${axis === 'x' ? 'p-1' : 'p-1.5'} ${byHand ? '' : 'scale-50 opacity-0'}`}
        >
          <LockFill />
        </button>
      </div>
    </div>
  )
}

// The lock's slot, per axis. In a row (`x`), the row's `gap-2` stays
// between the chevron and the slot even when it's empty, so the hidden
// slot cancels it (`-ml-2`) and takes no room; shown, `-ml-1` and `-my-1`
// match the chevron's `-m-1`, so the icons are as far apart as the
// chevron is from the title, and the row keeps its height. In the strip
// (`y`), the chevron and the lock share a column with no gap.
const lockSlot = {
  x: {
    shown: '-my-1 -ml-1 grid-cols-[1fr]',
    hidden: '-my-1 -ml-2 grid-cols-[0fr]',
  },
  y: { shown: 'grid-rows-[1fr]', hidden: 'grid-rows-[0fr]' },
} as const

// One status column of the horizontal layout. Both states are always
// rendered: the full column and, on top of it, the collapsed strip.
// `data-collapsed` picks which one shows; the `.board-column` block in
// `index.css` animates between them.
function Column({
  status,
  tasks,
  days,
  collapsed,
  byHand,
  focusRequest,
  onToggle,
  onUnlock,
  onOpenTask,
}: ColumnProps) {
  const label = statusLabel[status]
  const { collapseButton, expandButton } = useChevronFocus(
    focusRequest,
    collapsed
  )

  // `-mt-1` with the body's `pt-1` and the strip's `top-1`: the column
  // clips (`overflow-hidden`, for the width animation), so it reaches 4px
  // above the header, where the header buttons' focus rings stick out;
  // everything shown stays where it was
  return (
    <section
      aria-label={label}
      data-collapsed={collapsed ? '' : undefined}
      className={`board-column relative -mt-1 flex flex-col overflow-hidden ${collapsed ? 'w-11 min-w-11 grow-0' : 'w-64 min-w-64 grow'}`}
    >
      {/* The full column. Hidden (and out of the page's height) when
          collapsed; its fixed minimum width keeps the cards from reflowing
          while the column narrows */}
      <div
        inert={collapsed}
        className={`board-column-body min-w-64 pt-1 ${collapsed ? 'absolute inset-x-0 top-0' : ''}`}
      >
        <h2 className="mb-2 flex items-center gap-2 px-4 text-[13px] font-medium tracking-wide text-label-secondary uppercase">
          <span className={`size-2.5 rounded-full ${statusDot[status]}`} />
          {label}
          <button
            ref={collapseButton}
            type="button"
            aria-label={`Collapse ${label}`}
            aria-expanded="true"
            onClick={onToggle}
            className="-m-1 rounded-md p-1 hover:bg-fill-tertiary focus-visible:outline-2 focus-visible:outline-system-blue"
          >
            <Chevron direction="left" />
          </button>
          <UnlockButton
            label={label}
            byHand={byHand}
            onUnlock={onUnlock}
            axis="x"
          />
          <span className="ml-auto font-normal tabular-nums">
            {tasks.length}
          </span>
        </h2>
        <DayGroups days={days} onOpenTask={onOpenTask} />
      </div>

      {/* The collapsed strip: as tall as the board, the title sideways */}
      <div
        inert={!collapsed}
        className={`board-column-strip absolute inset-x-0 top-1 bottom-0 flex flex-col items-center gap-3 rounded-xl bg-grouped-secondary py-2 text-[13px] font-medium tracking-wide text-label-secondary uppercase ${collapsed ? '' : 'pointer-events-none'}`}
      >
        {/* The lock under the chevron, close to it */}
        <div className="flex flex-col items-center">
          <button
            ref={expandButton}
            type="button"
            aria-label={`Expand ${label}`}
            aria-expanded="false"
            onClick={onToggle}
            className="rounded-md p-1.5 hover:bg-fill-tertiary focus-visible:outline-2 focus-visible:outline-system-blue"
          >
            <Chevron direction="right" />
          </button>
          <UnlockButton
            label={label}
            byHand={byHand}
            onUnlock={onUnlock}
            axis="y"
          />
        </div>
        <span
          className={`size-2.5 shrink-0 rounded-full ${statusDot[status]}`}
        />
        <span className="whitespace-nowrap [writing-mode:vertical-rl]">
          {label}
        </span>
        <span className="font-normal tabular-nums">{tasks.length}</span>
      </div>
    </section>
  )
}

// One status column of the vertical layout: as wide as the board, its
// cards in a responsive grid. Like `Column`, both states are rendered: the
// full section and, on top, the collapsed strip, one header row tall with
// the title horizontal. The section is a one-row grid whose row animates
// between `1fr` and `0fr` (the `.board-column` block in `index.css`); its
// minimum height keeps the strip's row.
function VerticalColumn({
  status,
  tasks,
  days,
  collapsed,
  byHand,
  focusRequest,
  onToggle,
  onUnlock,
  onOpenTask,
}: ColumnProps) {
  const label = statusLabel[status]
  const { collapseButton, expandButton } = useChevronFocus(
    focusRequest,
    collapsed
  )

  return (
    <section
      aria-label={label}
      data-collapsed={collapsed ? '' : undefined}
      className={`board-column relative grid min-h-10 overflow-hidden ${collapsed ? 'grid-rows-[0fr]' : 'grid-rows-[1fr]'}`}
    >
      {/* The full section. Its row shrinks to nothing when collapsed; the
          cards keep their width, so they don't reflow meanwhile */}
      <div
        inert={collapsed}
        className="board-column-body min-h-0 overflow-hidden"
      >
        <h2 className="flex h-10 items-center gap-2 px-4 text-[13px] font-medium tracking-wide text-label-secondary uppercase">
          <span className={`size-2.5 rounded-full ${statusDot[status]}`} />
          {label}
          <button
            ref={collapseButton}
            type="button"
            aria-label={`Collapse ${label}`}
            aria-expanded="true"
            onClick={onToggle}
            className="-m-1 rounded-md p-1 hover:bg-fill-tertiary focus-visible:outline-2 focus-visible:outline-system-blue"
          >
            <Chevron direction="up" />
          </button>
          <UnlockButton
            label={label}
            byHand={byHand}
            onUnlock={onUnlock}
            axis="x"
          />
          <span className="ml-auto font-normal tabular-nums">
            {tasks.length}
          </span>
        </h2>
        {/* One card per row, full width, like a list */}
        <DayGroups days={days} onOpenTask={onOpenTask} />
      </div>

      {/* The collapsed strip: one header row, the title horizontal, laid
          out like the header so the two line up */}
      <div
        inert={!collapsed}
        className={`board-column-strip absolute inset-x-0 top-0 flex h-10 items-center gap-2 rounded-xl bg-grouped-secondary px-4 text-[13px] font-medium tracking-wide text-label-secondary uppercase ${collapsed ? '' : 'pointer-events-none'}`}
      >
        <span
          className={`size-2.5 shrink-0 rounded-full ${statusDot[status]}`}
        />
        {label}
        <button
          ref={expandButton}
          type="button"
          aria-label={`Expand ${label}`}
          aria-expanded="false"
          onClick={onToggle}
          className="-m-1 rounded-md p-1 hover:bg-fill-tertiary focus-visible:outline-2 focus-visible:outline-system-blue"
        >
          <Chevron direction="down" />
        </button>
        <UnlockButton
          label={label}
          byHand={byHand}
          onUnlock={onUnlock}
          axis="x"
        />
        <span className="ml-auto font-normal tabular-nums">{tasks.length}</span>
      </div>
    </section>
  )
}

// A column's cards, under a small date label per day they were updated
// (newest day first), in both layouts. The label is the day in the
// viewer's locale and time zone, e.g. "Oct 25, 2026", never "Today", so it
// doesn't go stale overnight. Quiet on purpose: it separates the days, and
// mustn't compete with the card titles.
function DayGroups({
  days,
  onOpenTask,
}: {
  days: readonly BoardDay[]
  onOpenTask: (taskId: string) => void
}) {
  return (
    <div className="space-y-4">
      {days.map(({ day, tasks }) => (
        <div key={day}>
          <h3 className="mb-1.5 px-4 text-xs text-label-secondary tabular-nums">
            <time dateTime={day}>{formatDay(day)}</time>
          </h3>
          <ul className="space-y-2">
            {tasks.map((task) => (
              <TaskCard key={task.task.id} task={task} onOpen={onOpenTask} />
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

// A `YYYY-MM-DD` day (`localDay`) as the viewer's locale writes it, with
// the year: "Oct 25, 2026" in English
function formatDay(day: string): string {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number)
  return new Date(year, month - 1, date).toLocaleDateString(undefined, {
    dateStyle: 'medium',
  })
}

// A card is one button that opens the task dialog. `data-task-card`
// finds it again to give it the focus back when the dialog closes. The
// hover and pressed tints are an overlay (`before:`), over the card's own
// background; the focus ring is inset, since the horizontal layout's
// columns clip what sticks out.
function TaskCard({
  task,
  onOpen,
}: {
  task: ParsedProjectTask
  onOpen: (taskId: string) => void
}) {
  return (
    <li>
      <button
        type="button"
        data-task-card={task.task.id}
        onClick={() => {
          onOpen(task.task.id)
        }}
        className="relative block w-full rounded-xl bg-grouped-secondary px-4 py-3 text-left before:pointer-events-none before:absolute before:inset-0 before:rounded-xl before:transition-colors hover:before:bg-fill-tertiary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-system-blue active:before:bg-fill"
      >
        <span className="block text-[15px] leading-snug text-label">
          {task.content.title}
        </span>
        <TaskMeta task={task} />
      </button>
    </li>
  )
}

// The card of a task on the board, if it's there
function taskCard(taskId: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(
    `[data-task-card="${CSS.escape(taskId)}"]`
  )
}

// A broken task file has no status, so no column: it's shown above the
// board instead of disappearing
function BrokenTasks({ tasks }: { tasks: readonly BrokenProjectTask[] }) {
  return (
    <section className="mb-5">
      <h2 className="mb-2 flex items-center gap-2 px-4 text-[13px] font-medium tracking-wide text-system-red uppercase">
        Unreadable task files
        <span className="ml-auto font-normal tabular-nums">{tasks.length}</span>
      </h2>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-2">
        {tasks.map((task) => (
          <li
            key={task.task.id}
            className="rounded-xl bg-grouped-secondary px-4 py-3"
          >
            <p className="text-[15px] leading-snug text-system-red">
              {task.error}
            </p>
            <TaskMeta task={task} />
          </li>
        ))}
      </ul>
    </section>
  )
}

// The id, and the worktree the shown copy came from (its folder's name; the
// full path on hover)
function TaskMeta({ task }: { task: ParsedProjectTask | BrokenProjectTask }) {
  return (
    <span className="mt-1 flex items-baseline justify-between gap-3 text-xs text-label-secondary">
      <span className="truncate font-mono">{task.task.id}</span>
      <span className="truncate" title={task.worktreePath}>
        {folderName(task.worktreePath)}
      </span>
    </span>
  )
}
