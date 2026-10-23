// Shared with the web package, so this file must not import anything
// Node-specific.

export type TaskDto = {
  id: string
  path: string
  content: string
  lastModified: number
}

export type WorktreeDto = {
  path: string
  tasks: TaskDto[]
}

export type ServerMessage =
  | { type: 'snapshot'; worktrees: WorktreeDto[] }
  | { type: 'worktree.added'; worktree: WorktreeDto }
  | { type: 'worktree.removed'; worktreePath: string }
  | { type: 'task.added'; worktreePath: string; task: TaskDto }
  | { type: 'task.changed'; worktreePath: string; task: TaskDto }
  | { type: 'task.removed'; worktreePath: string; taskId: string }
