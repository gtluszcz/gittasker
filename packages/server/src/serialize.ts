import type { Task } from '@monorepo/filesystem/src/task'
import type { Worktree } from '@monorepo/filesystem/src/worktree'
import type { TaskDto, WorktreeDto } from '@monorepo/server/src/messages'

export function serializeTask(task: Task): TaskDto {
  return {
    id: task.id,
    path: task.path,
    content:
      task.content instanceof Error
        ? { ok: false, error: task.content.message }
        : { ok: true, value: task.content },
    lastModified: task.lastModified,
  }
}

export function serializeWorktree(worktree: Worktree): WorktreeDto {
  return {
    path: worktree.path,
    tasks: [...worktree.tasks.values()].map(serializeTask),
  }
}
