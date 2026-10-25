import { useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { TaskStatusDto } from '@monorepo/server/src/messages'
import { ProjectNotFound } from '@monorepo/web/src/pages/NotFound'
import { selectBoard } from '@monorepo/web/src/projectSelectors'
import type {
  Board as BoardData,
  BrokenProjectTask,
  ParsedProjectTask,
} from '@monorepo/web/src/projectSelectors'
import { folderName } from '@monorepo/web/src/projectsQuery'
import type { ConnectionStatus } from '@monorepo/web/src/projectStore'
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

const columnLabel: Record<TaskStatusDto, string> = {
  backlog: 'Backlog',
  to_do: 'To do',
  in_progress: 'In progress',
  finished: 'Finished',
  cancelled: 'Cancelled',
}

// Each column's accent, one of Apple's system colors
const columnDot: Record<TaskStatusDto, string> = {
  backlog: 'bg-system-gray',
  to_do: 'bg-system-blue',
  in_progress: 'bg-system-orange',
  finished: 'bg-system-green',
  cancelled: 'bg-system-red',
}

// `/projects/$projectId`. The route's loader has waited for the first
// snapshot; from here on the store's live state is shown: one board for the
// whole project, each task once (its newest copy, `selectBoard`).
export function Dashboard() {
  const { project, status, error } = useProject()
  const board = useProjectSelector(selectBoard)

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
      {error !== undefined && (
        <p className="mb-5 text-[13px] text-system-red">{error.message}</p>
      )}

      {board.broken.length > 0 && <BrokenTasks tasks={board.broken} />}

      {/* Keyed by project: the columns' hand settings start over for
          another project */}
      <Board key={project.id} columns={board.columns} />
    </main>
  )
}

// The columns. An empty column collapses to a narrow strip on its own, and
// expands again when a task arrives. Its chevron sets it by hand instead,
// and a hand setting sticks while the page is open. Not saved anywhere (the
// user's rule): React state, gone on reload or another project.
function Board({ columns }: { columns: BoardData['columns'] }) {
  const [collapsedByHand, setCollapsedByHand] = useState<
    Partial<Record<TaskStatusDto, boolean>>
  >({})
  // The column whose chevron was just clicked: its other chevron (strip or
  // header) gets the focus, since the clicked one is hidden now
  const [toggled, setToggled] = useState<TaskStatusDto | undefined>(undefined)

  return (
    // Five columns don't fit a narrow window: the board scrolls sideways
    // instead of squeezing the cards
    <div className="-mx-6 flex flex-1 gap-4 overflow-x-auto px-6 pb-4">
      {columns.map(({ status, tasks }) => {
        const collapsed = collapsedByHand[status] ?? tasks.length === 0
        return (
          <Column
            key={status}
            status={status}
            tasks={tasks}
            collapsed={collapsed}
            focusChevron={toggled === status}
            onToggle={() => {
              setCollapsedByHand((current) => ({
                ...current,
                [status]: !collapsed,
              }))
              setToggled(status)
            }}
          />
        )
      })}
    </div>
  )
}

// One status column. Both layouts are always rendered: the full column and,
// on top of it, the collapsed strip. `data-collapsed` picks which one shows;
// the `.board-column` block in `index.css` animates between them.
function Column({
  status,
  tasks,
  collapsed,
  focusChevron,
  onToggle,
}: {
  status: TaskStatusDto
  tasks: readonly ParsedProjectTask[]
  collapsed: boolean
  focusChevron: boolean
  onToggle: () => void
}) {
  const label = columnLabel[status]
  const collapseButton = useRef<HTMLButtonElement>(null)
  const expandButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!focusChevron) return
    ;(collapsed ? expandButton : collapseButton).current?.focus()
  }, [focusChevron, collapsed])

  return (
    <section
      aria-label={label}
      data-collapsed={collapsed ? '' : undefined}
      className={`board-column relative flex flex-col overflow-hidden ${collapsed ? 'w-11 min-w-11 grow-0' : 'w-64 min-w-64 grow'}`}
    >
      {/* The full column. Hidden (and out of the page's height) when
          collapsed; its fixed minimum width keeps the cards from reflowing
          while the column narrows */}
      <div
        inert={collapsed}
        className={`board-column-body min-w-64 ${collapsed ? 'absolute inset-x-0 top-0' : ''}`}
      >
        <h2 className="mb-2 flex items-center gap-2 px-4 text-[13px] font-medium tracking-wide text-label-secondary uppercase">
          <span className={`size-2.5 rounded-full ${columnDot[status]}`} />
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
          <span className="ml-auto font-normal tabular-nums">
            {tasks.length}
          </span>
        </h2>
        <ul className="space-y-2">
          {tasks.map((task) => (
            <TaskCard key={task.task.id} task={task} />
          ))}
        </ul>
      </div>

      {/* The collapsed strip: as tall as the board, the title sideways */}
      <div
        inert={!collapsed}
        className={`board-column-strip absolute inset-0 flex flex-col items-center gap-3 rounded-xl bg-grouped-secondary py-2 text-[13px] font-medium tracking-wide text-label-secondary uppercase ${collapsed ? '' : 'pointer-events-none'}`}
      >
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
        <span
          className={`size-2.5 shrink-0 rounded-full ${columnDot[status]}`}
        />
        <span className="whitespace-nowrap [writing-mode:vertical-rl]">
          {label}
        </span>
        <span className="font-normal tabular-nums">{tasks.length}</span>
      </div>
    </section>
  )
}

// Points the way the column will go: left to collapse, right to expand
function Chevron({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={`size-3.5 ${direction === 'left' ? 'rotate-180' : ''}`}
    >
      <path
        d="M6 3.5 10.5 8 6 12.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function TaskCard({ task }: { task: ParsedProjectTask }) {
  // Cancelled tasks won't be done: muted and struck through so they don't
  // read as active work
  const cancelled = task.content.status === 'cancelled'
  return (
    <li className="rounded-xl bg-grouped-secondary px-4 py-3">
      <p
        className={`text-[15px] leading-snug ${cancelled ? 'text-label-tertiary line-through' : 'text-label'}`}
      >
        {task.content.title}
      </p>
      <TaskMeta task={task} />
    </li>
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
    <p className="mt-1 flex items-baseline justify-between gap-3 text-xs text-label-secondary">
      <span className="truncate font-mono">{task.task.id}</span>
      <span className="truncate" title={task.worktreePath}>
        {folderName(task.worktreePath)}
      </span>
    </p>
  )
}
