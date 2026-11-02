import { createSelector } from 'reselect'
import type {
  TaskContentDto,
  TaskDto,
  TaskStatusDto,
} from '@monorepo/server/src/messages'
import type { ProjectState } from '@monorepo/web/src/projectStore'

// Derived views of a project's live state (`ProjectState`), for the
// dashboard. Each selector is memoized on `state.worktrees`, which keeps its
// reference until it changes, so a selector returns the same result (same
// reference) until then, as `useSyncExternalStore` requires.

// One task as the board shows it: the copy that won, and where it came from
export type ProjectTask = {
  task: TaskDto
  worktreePath: string
}

// A task whose winning copy parsed, with its content at hand
export type ParsedProjectTask = ProjectTask & { content: TaskContentDto }

// A task whose winning copy can't be parsed
export type BrokenProjectTask = ProjectTask & { error: string }

// The board's columns, in order. The same list as `STATUSES` in
// `packages/filesystem/src/content.ts`, which is Node code, so not imported.
export const TASK_STATUSES: readonly TaskStatusDto[] = [
  'backlog',
  'to_do',
  'in_progress',
  'finished',
  'cancelled',
]

// One calendar day's tasks in a column: `day` is the day of their
// `updatedAt` in the viewer's time zone, as `YYYY-MM-DD`
export type BoardDay = {
  day: string
  tasks: readonly ParsedProjectTask[]
}

export type Board = {
  columns: readonly {
    status: TaskStatusDto
    // Newest `updatedAt` first, then by id
    tasks: readonly ParsedProjectTask[]
    // The same tasks in the same order, grouped by day (`groupByDay`)
    days: readonly BoardDay[]
  }[]
  // Tasks with no status to put them in a column
  broken: readonly BrokenProjectTask[]
}

const selectWorktrees = (state: ProjectState) => state.worktrees

// Newest first. A broken copy (no content) always comes first: it's usually
// the copy being edited right now (the user's decision). Parsed copies go by
// `updatedAt`, which travels with the content through git, so a fresh
// checkout of an old copy doesn't look new (file modification times aren't
// used at all). Version 1 and 2 files get the fixed time version 3 was
// introduced; any real version 3 edit is later, so an upgraded copy always
// beats a stale version 2 checkout of the same task. Returns 0 for two
// broken copies and for equal times.
function compareTasks(a: TaskDto, b: TaskDto): number {
  if (!a.content.ok || !b.content.ok) {
    return Number(a.content.ok) - Number(b.content.ok)
  }
  // `updatedAt` always has `toISOString()`'s exact format (the parser
  // checks), so text order is time order
  return compareText(b.content.value.updatedAt, a.content.value.updatedAt)
}

// Newest first (`compareTasks`); ties (several broken copies, or the same
// `updatedAt`, e.g. two migrated version 2 copies) go to the worktree path
// that sorts first, so the winner never depends on the worktrees' order.
function compareCopies(a: ProjectTask, b: ProjectTask): number {
  return (
    compareTasks(a.task, b.task) || compareText(a.worktreePath, b.worktreePath)
  )
}

// Code-unit order, the same everywhere (unlike `localeCompare`)
function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

// Every task once, across all worktrees: the "Latest snapshot" rule
// (`AGENTS.md`). The first copy by `compareCopies` wins: a broken one if
// there is any, otherwise the newest `updatedAt`. Sorted the same way, then
// by id: broken tasks first (by id), then newest `updatedAt` first.
export const selectProjectTasks = createSelector(
  [selectWorktrees],
  (worktrees): readonly ProjectTask[] => {
    const latest = new Map<string, ProjectTask>()
    for (const worktree of worktrees) {
      for (const task of worktree.tasks) {
        const copy = { task, worktreePath: worktree.path }
        const current = latest.get(task.id)
        if (current === undefined || compareCopies(copy, current) < 0) {
          latest.set(task.id, copy)
        }
      }
    }
    return [...latest.values()].sort(
      (a, b) =>
        compareTasks(a.task, b.task) || compareText(a.task.id, b.task.id)
    )
  }
)

// The calendar day of an ISO time in the viewer's time zone, as
// `YYYY-MM-DD` (the dialog shows `updatedAt` in that time zone too)
export function localDay(iso: string): string {
  const date = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

// Groups tasks sorted newest `updatedAt` first into one group per local day
// (`localDay`), newest day first, each day's tasks in their given order. So
// the tasks' overall order doesn't change: a group starts wherever the day
// does.
export function groupByDay(
  tasks: readonly ParsedProjectTask[]
): readonly BoardDay[] {
  const days: { day: string; tasks: ParsedProjectTask[] }[] = []
  for (const task of tasks) {
    const day = localDay(task.content.updatedAt)
    const last = days[days.length - 1]
    if (last?.day === day) last.tasks.push(task)
    else days.push({ day, tasks: [task] })
  }
  return days
}

// The tasks by status, one column per status (every status, even with no
// tasks), newest `updatedAt` first in each, then by id, and grouped by local
// day; broken files apart, by id.
export const selectBoard = createSelector(
  [selectProjectTasks],
  (tasks): Board => {
    const byStatus = new Map<TaskStatusDto, ParsedProjectTask[]>(
      TASK_STATUSES.map((status) => [status, []])
    )
    const broken: BrokenProjectTask[] = []
    for (const projectTask of tasks) {
      const { content } = projectTask.task
      if (content.ok) {
        byStatus
          .get(content.value.status)
          ?.push({ ...projectTask, content: content.value })
      } else {
        broken.push({ ...projectTask, error: content.error })
      }
    }
    return {
      columns: TASK_STATUSES.map((status) => {
        const tasks = byStatus.get(status) ?? []
        return { status, tasks, days: groupByDay(tasks) }
      }),
      broken,
    }
  }
)

// The tasks on the board (those whose winning copy parsed), by id: the task
// dialog reads its task and the related ones from here, so it stays live.
export const selectBoardTasksById = createSelector(
  [selectBoard],
  (board): ReadonlyMap<string, ParsedProjectTask> =>
    new Map(
      board.columns.flatMap(({ tasks }) =>
        tasks.map((task) => [task.task.id, task] as const)
      )
    )
)
