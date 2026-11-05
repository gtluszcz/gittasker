import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { BlockerLookup } from '@monorepo/web/src/blockers'
import { BOARD_FIELDS } from '@monorepo/web/src/boardFields'
import type { BoardFieldId } from '@monorepo/web/src/boardFields'
import {
  filterOf,
  filterTasks,
  restrictField,
} from '@monorepo/web/src/boardFilters'
import type { BoardFilter } from '@monorepo/web/src/boardFilters'
import { groupBoard } from '@monorepo/web/src/boardGrouping'
import type {
  BoardColumn,
  BoardField,
  GroupMark,
} from '@monorepo/web/src/boardGrouping'
import {
  BoardGroupingContext,
  BoardLayoutContext,
  CardSubtitleContext,
  useBoardLayout,
  useCardSubtitle,
} from '@monorepo/web/src/boardLayout'
import type {
  BoardGroupingState,
  BoardLayout,
  BoardLayoutState,
  BoardPaneState,
  CardSubtitleState,
} from '@monorepo/web/src/boardLayout'
import { cardSubtitle, SUBTITLE_ITEMS } from '@monorepo/web/src/cardSubtitle'
import { ResetButton } from '@monorepo/web/src/components/BoardFilters'
import { BoardToolbar } from '@monorepo/web/src/components/BoardToolbar'
import { Chevron } from '@monorepo/web/src/components/icons/Chevron'
import { LockFill } from '@monorepo/web/src/components/icons/LockFill'
import { Mark } from '@monorepo/web/src/components/Mark'
import { PaneToolbar } from '@monorepo/web/src/components/PaneToolbar'
import { TaskDialog } from '@monorepo/web/src/components/TaskDialog'
import type { PaneViewProps } from '@monorepo/web/src/paneViews'
import { selectBoardTasks } from '@monorepo/web/src/projectSelectors'
import type {
  BrokenProjectTask,
  ParsedProjectTask,
} from '@monorepo/web/src/projectSelectors'
import { folderName } from '@monorepo/web/src/projectsQuery'
import { useProject, useProjectSelector } from '@monorepo/web/src/useProject'

const NO_FILTERS: readonly BoardFilter<BoardFieldId>[] = []

// The Board view of a pane (`paneViews.ts`): one kanban board for the
// whole project, each task once (its newest copy, `selectBoardTasks`),
// only those matching the toolbar's filters, grouped into columns and
// sections by the fields chosen in the toolbar. The toolbar is the view's
// controls row, under the pane's header (`PaneToolbar`). Every setting
// is the pane's own (`state`), handed to the toolbar and the board
// through the contexts of `boardLayout.ts`, so each pane's board is set up
// on its own. Only on
// the project page, which has waited for the first snapshot; all panes
// read the same live store, so a split opens no connection.
export function BoardView({ state, setState }: PaneViewProps<BoardPaneState>) {
  const { project } = useProject()
  const { tasks, broken } = useProjectSelector(selectBoardTasks)
  const { grouping, layout, subtitle } = state
  // The filters, for the project they were set on: another project starts
  // with none
  const projectId = project?.id
  const filters =
    projectId !== undefined && state.filters?.projectId === projectId
      ? state.filters.filters
      : NO_FILTERS
  const setFilters = useCallback(
    (filters: readonly BoardFilter<BoardFieldId>[]) => {
      if (projectId === undefined) return
      setState((current) => ({ ...current, filters: { projectId, filters } }))
    },
    [projectId, setState]
  )
  const boardLayout = useMemo<BoardLayoutState>(
    () => ({
      layout,
      setLayout: (layout) => {
        setState((current) => ({ ...current, layout }))
      },
    }),
    [layout, setState]
  )
  const boardGrouping = useMemo<BoardGroupingState>(
    () => ({
      grouping,
      setGrouping: (grouping) => {
        setState((current) => ({ ...current, grouping }))
      },
    }),
    [grouping, setState]
  )
  const cardSubtitleState = useMemo<CardSubtitleState>(
    () => ({
      subtitle,
      setSubtitle: (subtitle) => {
        setState((current) => ({ ...current, subtitle }))
      },
    }),
    [subtitle, setState]
  )
  // Everything below shows only the tasks that match: the board, its
  // counts and the task dialog (`tasksById`)
  const shownTasks = useMemo(
    () => filterTasks(tasks, filters, BOARD_FIELDS),
    [tasks, filters]
  )
  const tasksById = useMemo(
    () => new Map(shownTasks.map((task) => [task.task.id, task] as const)),
    [shownTasks]
  )
  // Except the blockers' statuses in the dialog: a blocker this pane's
  // filters hide still shows whether it's finished, so it's always visible
  // whether a task can start
  const blockerLookup = useMemo(
    (): BlockerLookup => ({
      tasks: new Map(tasks.map((task) => [task.task.id, task] as const)),
      unreadable: new Set(broken.map(({ task }) => task.id)),
      shown: new Set(tasksById.keys()),
    }),
    [tasks, broken, tasksById]
  )
  // A filtered field groups only by the groups its filter keeps, so the
  // columns it excludes are hidden, not shown empty
  const columnFilter = filterOf(filters, grouping.columns)
  const sectionFilter =
    grouping.sections === null
      ? undefined
      : filterOf(filters, grouping.sections)
  const columnField = useMemo(
    () => restrictField(BOARD_FIELDS[grouping.columns], columnFilter),
    [grouping.columns, columnFilter]
  )
  const sectionField = useMemo(
    () =>
      grouping.sections === null
        ? undefined
        : restrictField(BOARD_FIELDS[grouping.sections], sectionFilter),
    [grouping.sections, sectionFilter]
  )
  const columns = useMemo(
    () => groupBoard(shownTasks, columnField, sectionField, layout),
    [shownTasks, columnField, sectionField, layout]
  )
  const noMatches = filters.length > 0 && shownTasks.length === 0
  // The task shown in the dialog, and the card that opened it (where the
  // focus goes back to). Only the id: the task itself is read live, so the
  // dialog follows edits to its file, and closes if it leaves this pane's
  // board. Each pane has its own dialog, following its own filters. React
  // state only, never stored or put in the URL (the user's default).
  const [openTask, setOpenTask] = useState<
    { id: string; openedFrom: string } | undefined
  >(undefined)
  const onOpenTask = useCallback((id: string) => {
    setOpenTask({ id, openedFrom: id })
  }, [])
  // The pane's content, where its cards are (other panes have cards for
  // the same tasks)
  const content = useRef<HTMLDivElement>(null)

  if (project === undefined) return null

  return (
    <BoardLayoutContext value={boardLayout}>
      <BoardGroupingContext value={boardGrouping}>
        <CardSubtitleContext value={cardSubtitleState}>
          <PaneToolbar>
            <BoardToolbar
              tasks={tasks}
              filters={filters}
              onFiltersChange={setFilters}
            />
          </PaneToolbar>
          {/* The pane's scroller: down, and the board's columns sideways
              in the horizontal layout (`Board`) */}
          <div
            ref={content}
            className="flex h-full flex-col overflow-y-auto px-4 pt-4"
          >
            {broken.length > 0 && <BrokenTasks tasks={broken} />}

            {noMatches && (
              <NoMatches
                onReset={() => {
                  setFilters(NO_FILTERS)
                }}
              />
            )}
            {/* Keyed by project: the columns' hand settings start over for
                another project. Hidden, not removed, when no task matches,
                so they're kept for when the filters change */}
            <Board
              key={project.id}
              hidden={noMatches}
              columns={columns}
              columnFieldId={grouping.columns}
              columnField={columnField}
              sectionField={sectionField}
              onOpenTask={onOpenTask}
            />
          </div>

          <TaskDialog
            task={openTask && tasksById.get(openTask.id)}
            tasksById={tasksById}
            blockerLookup={blockerLookup}
            githubUrl={project.githubUrl}
            onShow={(id) => {
              setOpenTask((current) => current && { ...current, id })
            }}
            onClose={() => {
              // The dialog gives the focus back to what had it before, but
              // a click doesn't focus a button in Safari, so the card is
              // focused here (if it's still on this pane's board)
              if (openTask !== undefined) {
                taskCard(content.current, openTask.openedFrom)?.focus()
              }
              setOpenTask(undefined)
            }}
          />
        </CardSubtitleContext>
      </BoardGroupingContext>
    </BoardLayoutContext>
  )
}

// In place of the board when the filters leave no task, with a way out
function NoMatches({ onReset }: { onReset: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 pb-16 text-center">
      <p className="text-[17px] text-label-secondary">
        No tasks match the filters
      </p>
      <ResetButton onReset={onReset} />
    </div>
  )
}

// The columns, in the layout chosen in the board toolbar: side by side
// (horizontal) or stacked (vertical). An empty column (only a field with
// fixed groups, such as status, has them) collapses to a strip on its own
// (narrow, or short when vertical), and expands again when a task arrives.
// Its chevron sets it by hand instead, and a hand setting sticks while the
// pane shows the board, in both layouts, shown by a lock next to the
// chevron; the lock's click makes the column automatic again. Hand
// settings are kept per field and group, so each field's columns keep
// their own. Not saved anywhere (the user's rule): this board's React
// state, so each pane has its own (a split's new pane starts with none),
// gone on reload or another project.
function Board({
  hidden,
  columns,
  columnFieldId,
  columnField,
  sectionField,
  onOpenTask,
}: {
  hidden: boolean
  columns: readonly BoardColumn[]
  // The columns' field, and its id (which keeps hand settings apart)
  columnFieldId: string
  columnField: BoardField
  sectionField: BoardField | undefined
  onOpenTask: (taskId: string) => void
}) {
  const { layout } = useBoardLayout()
  // Columns reversed side by side (`reverseHorizontally`, e.g. days: the
  // latest on the right) start scrolled to the right end, so the latest
  // are in view: when the board opens, and when it switches to those
  // columns or to the horizontal layout. Before paint, so it doesn't jump.
  const scroller = useRef<HTMLDivElement>(null)
  const startAtEnd =
    layout === 'horizontal' && columnField.reverseHorizontally === true
  useLayoutEffect(() => {
    const element = scroller.current
    if (startAtEnd && element !== null) element.scrollLeft = element.scrollWidth
  }, [startAtEnd, columnFieldId])
  const [collapsedByHand, setCollapsedByHand] = useState<
    // By column key (field and group). `undefined`: automatic (never set,
    // or unlocked)
    Partial<Record<string, boolean | undefined>>
  >({})
  // The column whose chevron or lock was just clicked: the chevron of its
  // visible state gets the focus, since the clicked button is hidden now
  // (or, for a lock that changed nothing, is about to fade out). `request`
  // counts the clicks, so every click asks again. Only in the layout it was
  // clicked in: after a switch, the focus stays on the switcher.
  const [focus, setFocus] = useState<
    { column: string; layout: BoardLayout; request: number } | undefined
  >(undefined)
  const requestFocus = (column: string) => {
    setFocus((current) => ({
      column,
      layout,
      request: (current?.request ?? 0) + 1,
    }))
  }

  return (
    <div
      ref={scroller}
      hidden={hidden}
      className={
        layout === 'horizontal'
          ? // Five status columns (or one per day) don't fit a narrow window: the
            // board scrolls sideways instead of squeezing the cards.
            // `-mt-1 pt-1`: room for the columns' `-mt-1` (see `Column`)
            // inside the scroller
            '-mx-4 -mt-1 flex min-h-64 flex-1 gap-4 overflow-x-auto px-4 pt-1 pb-4'
          : // Full width, one under the other: the pane scrolls down
            'flex flex-col gap-4 pb-4'
      }
    >
      {columns.map((column) => {
        const key = `${columnFieldId}:${column.group}`
        const byHand = collapsedByHand[key]
        const collapsed = byHand ?? column.tasks.length === 0
        const props = {
          label: columnField.label(column.group),
          mark: columnField.mark?.(column.group),
          column,
          sectionField,
          collapsed,
          byHand: byHand !== undefined,
          onOpenTask,
          focusRequest:
            focus?.column === key && focus.layout === layout
              ? focus.request
              : undefined,
          onToggle: () => {
            setCollapsedByHand((current) => ({
              ...current,
              [key]: !collapsed,
            }))
            requestFocus(key)
          },
          onUnlock: () => {
            setCollapsedByHand((current) => ({
              ...current,
              [key]: undefined,
            }))
            requestFocus(key)
          },
        }
        // Keyed by layout too: a switch mounts new columns, so it jumps
        // instead of animating from one layout's sizes to the other's
        return layout === 'horizontal' ? (
          <Column key={`horizontal-${key}`} {...props} />
        ) : (
          <VerticalColumn key={`vertical-${key}`} {...props} />
        )
      })}
    </div>
  )
}

type ColumnProps = {
  // The column's group, as its field shows it
  label: string
  mark: GroupMark | undefined
  // Its tasks, and its sections if the board has them
  column: BoardColumn
  sectionField: BoardField | undefined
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

// One column of the horizontal layout. Both states are always
// rendered: the full column and, on top of it, the collapsed strip.
// `data-collapsed` picks which one shows; the `.board-column` block in
// `index.css` animates between them.
function Column({
  label,
  mark,
  column,
  sectionField,
  collapsed,
  byHand,
  focusRequest,
  onToggle,
  onUnlock,
  onOpenTask,
}: ColumnProps) {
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
          <Mark mark={mark} />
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
            {column.tasks.length}
          </span>
        </h2>
        <ColumnTasks
          column={column}
          sectionField={sectionField}
          onOpenTask={onOpenTask}
        />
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
        <Mark mark={mark} />
        <span className="whitespace-nowrap [writing-mode:vertical-rl]">
          {label}
        </span>
        <span className="font-normal tabular-nums">{column.tasks.length}</span>
      </div>
    </section>
  )
}

// One column of the vertical layout: as wide as the board, its
// cards in a responsive grid. Like `Column`, both states are rendered: the
// full section and, on top, the collapsed strip, one header row tall with
// the title horizontal. The section is a one-row grid whose row animates
// between `1fr` and `0fr` (the `.board-column` block in `index.css`); its
// minimum height keeps the strip's row.
function VerticalColumn({
  label,
  mark,
  column,
  sectionField,
  collapsed,
  byHand,
  focusRequest,
  onToggle,
  onUnlock,
  onOpenTask,
}: ColumnProps) {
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
          <Mark mark={mark} />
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
            {column.tasks.length}
          </span>
        </h2>
        {/* One card per row, full width, like a list */}
        <ColumnTasks
          column={column}
          sectionField={sectionField}
          onOpenTask={onOpenTask}
        />
      </div>

      {/* The collapsed strip: one header row, the title horizontal, laid
          out like the header so the two line up */}
      <div
        inert={!collapsed}
        className={`board-column-strip absolute inset-x-0 top-0 flex h-10 items-center gap-2 rounded-xl bg-grouped-secondary px-4 text-[13px] font-medium tracking-wide text-label-secondary uppercase ${collapsed ? '' : 'pointer-events-none'}`}
      >
        <Mark mark={mark} />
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
        <span className="ml-auto font-normal tabular-nums">
          {column.tasks.length}
        </span>
      </div>
    </section>
  )
}

// A column's cards: one list or, when the board has sections, one list
// per section (only the sections with tasks, in their field's order), each
// under a small label, in both layouts (in the vertical one the label
// spans the full width). The label is quiet on purpose: it separates the
// sections, and mustn't compete with the card titles. A collapsed column
// shows none of this.
function ColumnTasks({
  column,
  sectionField,
  onOpenTask,
}: {
  column: BoardColumn
  sectionField: BoardField | undefined
  onOpenTask: (taskId: string) => void
}) {
  if (column.sections === undefined || sectionField === undefined) {
    return <TaskCards tasks={column.tasks} onOpenTask={onOpenTask} />
  }
  return (
    <div className="space-y-4">
      {column.sections.map((section) => (
        <div key={section.group}>
          <h3 className="mb-1.5 flex items-center gap-1.5 px-4 text-xs text-label-secondary tabular-nums">
            <Mark mark={sectionField.mark?.(section.group)} small />
            {sectionField.label(section.group)}
          </h3>
          <TaskCards tasks={section.tasks} onOpenTask={onOpenTask} />
        </div>
      ))}
    </div>
  )
}

function TaskCards({
  tasks,
  onOpenTask,
}: {
  tasks: readonly ParsedProjectTask[]
  onOpenTask: (taskId: string) => void
}) {
  return (
    <ul className="space-y-2">
      {tasks.map((task) => (
        <TaskCard key={task.task.id} task={task} onOpen={onOpenTask} />
      ))}
    </ul>
  )
}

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
// their own.
function TaskCard({
  task,
  onOpen,
}: {
  task: ParsedProjectTask
  onOpen: (taskId: string) => void
}) {
  const open = () => {
    onOpen(task.task.id)
  }
  return (
    <li
      onClick={(event) => {
        // The title button opens it itself, the others do something else
        if (event.target instanceof Element && event.target.closest('button'))
          return
        open()
      }}
      className="relative rounded-xl bg-grouped-secondary px-4 py-3 select-none before:pointer-events-none before:absolute before:inset-0 before:rounded-xl before:transition-colors hover:not-has-[button:not([data-task-card]):hover]:before:bg-fill-tertiary active:not-has-[button:not([data-task-card]):active]:before:bg-fill"
    >
      <button
        type="button"
        data-task-card={task.task.id}
        onClick={open}
        className="block w-full text-left text-[15px] leading-snug text-label outline-none after:pointer-events-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-system-blue"
      >
        {task.content.title}
      </button>
      <TaskSubtitle task={task} />
    </li>
  )
}

// The card of a task on a pane's board, if it's there
function taskCard(
  pane: HTMLElement | null,
  taskId: string
): HTMLElement | null | undefined {
  return pane?.querySelector<HTMLElement>(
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
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(18rem,100%),1fr))] gap-2">
        {tasks.map((task) => (
          <li
            key={task.task.id}
            className="rounded-xl bg-grouped-secondary px-4 py-3"
          >
            <p className="text-[15px] leading-snug text-system-red">
              {task.error}
            </p>
            <BrokenTaskMeta task={task} />
          </li>
        ))}
      </ul>
    </section>
  )
}

// A task card's subtitle: the items chosen with the toolbar's eye button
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

// An unreadable file's subtitle, whatever the eye button chose: its full
// id (it has no type), then the worktree the shown copy came from (its
// folder's name; the full path on hover), the part cut short
function BrokenTaskMeta({ task }: { task: BrokenProjectTask }) {
  return (
    <span className="mt-1 flex items-center justify-between gap-3 text-xs text-label-secondary">
      <span className="truncate font-mono">{task.task.id}</span>
      <span className="truncate" title={task.worktreePath}>
        {folderName(task.worktreePath)}
      </span>
    </span>
  )
}
