import type { TaskDto, TaskStatusDto } from '@monorepo/server/src/messages'
import { ProjectNotFound } from '@monorepo/web/src/pages/NotFound'
import { useProject } from '@monorepo/web/src/useProject'

const statusLabel = {
  connecting: 'Connecting…',
  open: 'Connected',
  closed: 'Disconnected, retrying…',
  failed: 'Disconnected',
} as const

const taskStatusLabel: Record<TaskStatusDto, string> = {
  backlog: 'Backlog',
  to_do: 'To do',
  in_progress: 'In progress',
  finished: 'Finished',
  cancelled: 'Cancelled',
}

const taskStatusStyle: Record<TaskStatusDto, string> = {
  backlog: 'bg-gray-100 text-gray-600',
  to_do: 'bg-blue-100 text-blue-700',
  in_progress: 'bg-amber-100 text-amber-800',
  finished: 'bg-green-100 text-green-700',
  cancelled: 'bg-gray-100 text-gray-400',
}

// `/projects/$projectId`. The route's loader has waited for the first
// snapshot; from here on the store's live state is shown.
export function Dashboard() {
  const { project, worktrees, status, error } = useProject()

  // After a reconnect, the server may no longer know the project
  if (error?.isNotFound) return <ProjectNotFound />
  if (project === undefined) return null

  return (
    <main className="mx-auto max-w-3xl p-6">
      <header className="mb-6 flex items-baseline justify-between">
        <h1 className="text-2xl font-bold">{project.name}</h1>
        <span className="text-sm text-gray-500">{statusLabel[status]}</span>
      </header>
      {error !== undefined && (
        <p className="mb-6 text-sm text-red-600">{error.message}</p>
      )}

      {worktrees.length === 0 ? (
        <p className="text-gray-500">No worktrees.</p>
      ) : (
        <ul className="space-y-4">
          {worktrees.map((worktree) => (
            <li key={worktree.path} className="rounded border p-4">
              <h2 className="font-mono text-sm font-semibold">
                {worktree.path}
              </h2>
              {worktree.tasks.length === 0 ? (
                <p className="mt-2 text-sm text-gray-500">No tasks.</p>
              ) : (
                <ul className="mt-2 list-disc pl-5">
                  {[...worktree.tasks]
                    .sort((a, b) => a.id.localeCompare(b.id))
                    .map((task) => (
                      <TaskItem key={task.id} task={task} />
                    ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}

// A broken task file shows its error instead of disappearing
function TaskItem({ task }: { task: TaskDto }) {
  const id = <span className="font-mono text-xs text-gray-500">{task.id}</span>

  if (!task.content.ok) {
    return (
      <li>
        {id} <span className="text-sm text-red-600">{task.content.error}</span>
      </li>
    )
  }

  const { title, status } = task.content.value
  return (
    <li>
      <span
        className={`rounded px-1.5 py-0.5 text-xs font-medium ${taskStatusStyle[status]}`}
      >
        {taskStatusLabel[status]}
      </span>{' '}
      {/* Cancelled tasks won't be done: struck through so they don't read as
          active work */}
      <span
        className={status === 'cancelled' ? 'text-gray-400 line-through' : ''}
      >
        {title}
      </span>{' '}
      {id}
    </li>
  )
}
