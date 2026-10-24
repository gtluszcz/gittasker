// Shared with the web package, so this file must not import anything
// Node-specific.

// A parsed task file, in the latest format version.
export type TaskContentDto = {
  title: string
  version: number
  status: TaskStatusDto
  description: string
}

// Where a task stands, from not planned yet to done.
export type TaskStatusDto =
  | 'backlog'
  | 'to_do'
  | 'in_progress'
  | 'finished'
  | 'cancelled'

export type TaskDto = {
  id: string
  path: string
  // Either the parsed task or why its file couldn't be parsed
  content: { ok: true; value: TaskContentDto } | { ok: false; error: string }
  lastModified: number
}

export type WorktreeDto = {
  path: string
  tasks: TaskDto[]
}

// The project the server watches. `id` is short, URL-safe and stable: the
// same across restarts and for every worktree and subfolder of the repo.
export type ProjectDto = {
  id: string
  // For display: the repo folder's name
  name: string
}

export type ServerMessage =
  | { type: 'snapshot'; project: ProjectDto; worktrees: WorktreeDto[] }
  | { type: 'worktree.added'; worktree: WorktreeDto }
  | { type: 'worktree.removed'; worktreePath: string }
  | { type: 'task.added'; worktreePath: string; task: TaskDto }
  | { type: 'task.changed'; worktreePath: string; task: TaskDto }
  | { type: 'task.removed'; worktreePath: string; taskId: string }
