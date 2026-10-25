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

export type Board = {
  columns: readonly {
    status: TaskStatusDto
    tasks: readonly ParsedProjectTask[]
  }[]
  // Tasks with no status to put them in a column
  broken: readonly BrokenProjectTask[]
}

const selectWorktrees = (state: ProjectState) => state.worktrees

// When a copy of a task was last edited, in ms: its `updatedAt` if it has a
// valid one (format version 3), otherwise the file's mtime (`lastModified`),
// as for version 1 and 2 files and files that can't be parsed. `updatedAt`
// travels with the content through git, so a fresh checkout of an old copy
// doesn't look new the way its mtime does.
export function taskUpdatedAt(task: TaskDto): number {
  if (task.content.ok && task.content.value.updatedAt !== null) {
    const time = Date.parse(task.content.value.updatedAt)
    if (!Number.isNaN(time)) return time
  }
  return task.lastModified
}

// Newest first; ties go to the worktree path that sorts first, so the
// winner never depends on the worktrees' order.
function compareCopies(a: ProjectTask, b: ProjectTask): number {
  return (
    taskUpdatedAt(b.task) - taskUpdatedAt(a.task) ||
    compareText(a.worktreePath, b.worktreePath)
  )
}

// Code-unit order, the same everywhere (unlike `localeCompare`)
function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

// Every task once, across all worktrees: the "Latest snapshot" rule
// (`AGENTS.md`). The copy with the newest `taskUpdatedAt` (`updatedAt`,
// else the mtime) wins, even if its file can't be parsed and an older copy's
// can (the user's decision: the newest copy is what the task is now). Newest
// first, then by id.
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
        taskUpdatedAt(b.task) - taskUpdatedAt(a.task) ||
        compareText(a.task.id, b.task.id)
    )
  }
)

// The tasks by status, one column per status (every status, even with no
// tasks), newest first in each; broken files apart.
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
      columns: TASK_STATUSES.map((status) => ({
        status,
        tasks: byStatus.get(status) ?? [],
      })),
      broken,
    }
  }
)
