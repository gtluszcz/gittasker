import type { TaskStatusDto } from '@monorepo/server/src/messages'

// How each status is shown, on the board's columns and in the task dialog
export const statusLabel: Record<TaskStatusDto, string> = {
  backlog: 'Backlog',
  to_do: 'To do',
  in_progress: 'In progress',
  finished: 'Finished',
  cancelled: 'Cancelled',
}

// Each status's accent, one of Apple's system colors
export const statusDot: Record<TaskStatusDto, string> = {
  backlog: 'bg-system-gray',
  to_do: 'bg-system-blue',
  in_progress: 'bg-system-orange',
  finished: 'bg-system-green',
  cancelled: 'bg-system-red',
}
