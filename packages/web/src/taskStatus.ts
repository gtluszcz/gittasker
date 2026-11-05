import type { TaskStatusDto, TaskTypeDto } from '@monorepo/server/src/messages'
import type { GroupIcon } from '@monorepo/web/src/boardGrouping'
import { BookmarkFill } from '@monorepo/web/src/components/icons/BookmarkFill'
import { LadybugFill } from '@monorepo/web/src/components/icons/LadybugFill'
import { WrenchFill } from '@monorepo/web/src/components/icons/WrenchFill'

// How each status is shown, on the board's columns and in the task dialog
export const statusLabel: Record<TaskStatusDto, string> = {
  backlog: 'Backlog',
  to_do: 'To do',
  in_progress: 'In progress',
  finished: 'Finished',
  cancelled: 'Cancelled',
}

// The task types in the board's order (the user's decision). The same as
// `TYPES` in `packages/filesystem/src/taskFile/fields.ts`, which is Node
// code, so not imported.
export const TASK_TYPES: readonly TaskTypeDto[] = ['feature', 'fix', 'chore']

// How each task type is shown, on the board and in the task dialog
export const typeLabel: Record<TaskTypeDto, string> = {
  feature: 'Feature',
  chore: 'Chore',
  fix: 'Fix',
}

// Each status's accent, one of Apple's system colors
export const statusDot: Record<TaskStatusDto, string> = {
  backlog: 'bg-system-gray',
  to_do: 'bg-system-blue',
  in_progress: 'bg-system-orange',
  finished: 'bg-system-green',
  cancelled: 'bg-system-red',
}

// Each type's icon and its colour, one of Apple's system colors (a text
// colour: the icons draw in `currentColor`)
export const typeIcon: Record<TaskTypeDto, { icon: GroupIcon; color: string }> =
  {
    feature: { icon: BookmarkFill, color: 'text-system-red' },
    fix: { icon: LadybugFill, color: 'text-system-orange' },
    chore: { icon: WrenchFill, color: 'text-system-gray' },
  }
