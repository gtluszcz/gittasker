import type { RemoteTaskCopy } from '@monorepo/filesystem/src/remoteTasks'
import type { Task } from '@monorepo/filesystem/src/task'
import type { Worktree } from '@monorepo/filesystem/src/worktree'
import type {
  RemoteTaskDto,
  TaskDto,
  WorktreeDto,
} from '@monorepo/server/src/messages'

export function serializeTask(
  task: Pick<Task, 'id' | 'path' | 'content'>
): TaskDto {
  return {
    id: task.id,
    path: task.path,
    content:
      task.content instanceof Error
        ? { ok: false, error: task.content.message }
        : { ok: true, value: task.content },
  }
}

export function serializeWorktree(worktree: Worktree): WorktreeDto {
  return {
    path: worktree.path,
    tasks: [...worktree.tasks.values()].map(serializeTask),
  }
}

export function serializeRemoteTask(copy: RemoteTaskCopy): RemoteTaskDto {
  return { branch: copy.branch, task: serializeTask(copy.task) }
}
