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
// dashboard. Each selector is memoized on `state.worktrees`,
// `state.remoteTasks` and the project's final branch, which keep their
// references until they change, so a
// selector returns the same result (same reference) until then, as
// `useSyncExternalStore` requires.

// Where a task's shown copy is: a file in one of the project's worktrees
// (`path`: the worktree's folder), or a file at the tip of a branch of the
// `origin` remote (`branch`: `origin/main`), which isn't on this machine
export type TaskSource =
  | { kind: 'worktree'; path: string }
  | { kind: 'remote'; branch: string }

// One task as the board shows it: the copy that won, and where it came from
export type ProjectTask = {
  task: TaskDto
  source: TaskSource
  // Whether the task is a draft: it has no copy on the project's final
  // branch (`selectFinalBranchTasks`), neither this one nor another
  draft: boolean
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
const selectRemoteTasks = (state: ProjectState) => state.remoteTasks
// `undefined` until the first snapshot (then there are no tasks either)
const selectFinalBranch = (state: ProjectState) => state.project?.finalBranch

// The ids of the tasks that aren't drafts: those with at least one copy on
// the project's final branch (`ProjectDto.finalBranch`: `main`, or `master`),
// whichever copy the board shows for them. A copy counts when it's in a
// worktree that has the final branch checked out (the files on disk, like
// every worktree copy, committed or not; local, so pushed or not), or at
// the tip of `origin`'s branch of that name, as of the last fetch (the
// server marks those). Whether it parses doesn't matter. A worktree on a
// detached HEAD is on no branch.
export const selectFinalBranchTasks = createSelector(
  [selectWorktrees, selectRemoteTasks, selectFinalBranch],
  (worktrees, remoteTasks, finalBranch): ReadonlySet<string> => {
    const onFinalBranch = new Set<string>()
    for (const worktree of worktrees) {
      if (worktree.branch === null || worktree.branch !== finalBranch) continue
      for (const task of worktree.tasks) onFinalBranch.add(task.id)
    }
    for (const remote of remoteTasks) {
      if (remote.onFinalBranch) onFinalBranch.add(remote.task.id)
    }
    return onFinalBranch
  }
)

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

// Among worktree copies: newest first (`compareTasks`); ties (several
// broken copies, or the same `updatedAt`, e.g. two migrated version 2
// copies) go to the worktree path that sorts first, so the winner never
// depends on the worktrees' order.
function compareWorktreeCopies(a: WorktreeCopy, b: WorktreeCopy): number {
  return compareTasks(a.task, b.task) || compareText(a.path, b.path)
}

type WorktreeCopy = { task: TaskDto; path: string }

// Whether a task's copy on the remote is shown instead of the best copy
// in the worktrees (`undefined`: no worktree has the task). Only when it
// parses and is newer than a worktree copy that parses too: on equal
// `updatedAt` the worktree copy stays (nearly every task on `origin/main`
// equals the local copy, and only a local copy has a file to open), and a
// worktree copy that can't be parsed always stays (it's being edited). A
// remote copy that can't be parsed is shown only for a task no worktree
// has.
function remoteWins(remote: TaskDto, local: TaskDto | undefined): boolean {
  if (local === undefined) return true
  if (!remote.content.ok || !local.content.ok) return false
  return remote.content.value.updatedAt > local.content.value.updatedAt
}

// Code-unit order, the same everywhere (unlike `localeCompare`)
function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

// Every task once, across all worktrees and the remote's branches: the
// "Latest snapshot" rule (`AGENTS.md`). Among the worktrees the first copy
// by `compareWorktreeCopies` wins: a broken one if there is any, otherwise
// the newest `updatedAt`. Then the task's copy on the remote (one per
// task: the server has picked the newest that parses among the branches)
// takes its place if `remoteWins`. Sorted the same way, then by id: broken
// tasks first (by id), then newest `updatedAt` first. Each says whether
// it's a draft (not on the final branch), which never changes the copy
// shown.
export const selectProjectTasks = createSelector(
  [selectWorktrees, selectRemoteTasks, selectFinalBranchTasks],
  (worktrees, remoteTasks, finalBranchTasks): readonly ProjectTask[] => {
    const local = new Map<string, WorktreeCopy>()
    for (const worktree of worktrees) {
      for (const task of worktree.tasks) {
        const copy = { task, path: worktree.path }
        const current = local.get(task.id)
        if (current === undefined || compareWorktreeCopies(copy, current) < 0) {
          local.set(task.id, copy)
        }
      }
    }
    const latest = new Map<string, ProjectTask>()
    for (const [id, { task, path }] of local) {
      latest.set(id, {
        task,
        source: { kind: 'worktree', path },
        draft: !finalBranchTasks.has(id),
      })
    }
    for (const { branch, task } of remoteTasks) {
      if (remoteWins(task, local.get(task.id)?.task)) {
        latest.set(task.id, {
          task,
          source: { kind: 'remote', branch },
          draft: !finalBranchTasks.has(task.id),
        })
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
