import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'

// A task's blocker (an id in its `blockedBy`), as the task dialog shows it
export type Blocker =
  // A task on the board. `shown`: the filters show it, so the dialog can
  // switch to it; a hidden one still shows its title and status, so it's
  // always visible whether the task can start.
  | { id: string; kind: 'task'; task: ParsedProjectTask; shown: boolean }
  // A task whose file can't be parsed: its status isn't known
  | { id: string; kind: 'unreadable' }
  // No task has this id (a mistake, or a task that's been deleted)
  | { id: string; kind: 'unknown' }

// Where the dialog looks blockers up: every task on the board, the filters
// aside, by id; the ids of the unreadable task files; and the ids the
// filters show
export type BlockerLookup = {
  tasks: ReadonlyMap<string, ParsedProjectTask>
  unreadable: ReadonlySet<string>
  shown: ReadonlySet<string>
}

// The blockers of a task, in its `blockedBy` order
export function describeBlockers(
  blockedBy: readonly string[],
  lookup: BlockerLookup
): Blocker[] {
  return blockedBy.map((id): Blocker => {
    const task = lookup.tasks.get(id)
    if (task !== undefined) {
      return { id, kind: 'task', task, shown: lookup.shown.has(id) }
    }
    if (lookup.unreadable.has(id)) return { id, kind: 'unreadable' }
    return { id, kind: 'unknown' }
  })
}
