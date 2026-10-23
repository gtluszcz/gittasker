import type { Task } from '@monorepo/filesystem/src/task'
import type { Worktree } from '@monorepo/filesystem/src/worktree'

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

export function serializeTask(task: Task): TaskDto {
  return {
    id: task.id,
    path: task.path,
    content: task.content,
    lastModified: task.lastModified,
  }
}

export function serializeWorktree(worktree: Worktree): WorktreeDto {
  return {
    path: worktree.path,
    tasks: [...worktree.tasks.values()].map(serializeTask),
  }
}
