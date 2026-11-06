import { createSelector } from 'reselect'
import type {
  TaskContentDto,
  TaskDto,
  TaskStatusDto,
} from '@monorepo/server/src/messages'
import { findBlockedByCycles } from '@monorepo/web/src/blockedByCycles'
import type { BlockedByCycle } from '@monorepo/web/src/blockedByCycles'
import type { ProjectState } from '@monorepo/web/src/projectStore'
import { findUnblockedTasks } from '@monorepo/web/src/unblockedTasks'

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

// Every status, in the board's order. The same list as `STATUSES` in
// `packages/filesystem/src/taskFile/fields.ts`, which is Node code, so not
// imported.
export const TASK_STATUSES: readonly TaskStatusDto[] = [
  'backlog',
  'to_do',
  'in_progress',
  'finished',
  'cancelled',
]

// The tasks the board shows, before it groups them (`groupBoard` in
// `boardGrouping.ts`, by the fields chosen in the toolbar)
export type BoardTasks = {
  // Tasks whose winning copy parsed: newest `updatedAt` first, then by id
  tasks: readonly ParsedProjectTask[]
  // Tasks with no content to group them by, by id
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

// The project's tasks for the board: the parsed ones, newest `updatedAt`
// first, then by id, and the broken files apart, by id. The board groups
// them by the fields chosen in the toolbar (`groupBoard`), outside this
// selector, so switching fields doesn't depend on the project's state.
export const selectBoardTasks = createSelector(
  [selectProjectTasks],
  (projectTasks): BoardTasks => {
    const tasks: ParsedProjectTask[] = []
    const broken: BrokenProjectTask[] = []
    for (const projectTask of projectTasks) {
      const { content } = projectTask.task
      if (content.ok) tasks.push({ ...projectTask, content: content.value })
      else broken.push({ ...projectTask, error: content.error })
    }
    return { tasks, broken }
  }
)

// The project's `blockedBy` cycles (`findBlockedByCycles`), from all its
// tasks: worked out once per change to the tasks, for every Graph pane,
// never on a render or a hover
export const selectBlockedByCycles = createSelector(
  [selectBoardTasks],
  ({ tasks }): readonly BlockedByCycle[] => findBlockedByCycles(tasks)
)

// The ids of the tasks that can be started now (`findUnblockedTasks`), from
// all the project's tasks, whatever a pane shows: worked out once per change
// to the tasks, like the cycles
export const selectUnblockedTasks = createSelector(
  [selectBoardTasks, selectBlockedByCycles],
  ({ tasks }, cycles): ReadonlySet<string> => findUnblockedTasks(tasks, cycles)
)
