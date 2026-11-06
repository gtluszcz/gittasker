import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'
import { isInGraph } from '@monorepo/web/src/taskGraph'
import type { TaskGraph } from '@monorepo/web/src/taskGraph'

// `blockedBy` cycles: tasks that block each other, directly or through
// other tasks, so none of them can ever be finished. Only a mistake in the
// task files makes one (the parser can't check, since one file can't see
// the others), and the Graph view warns about it (`CycleWarning`). Pure.

// The tasks of one cycle, in the order they were given (the board's).
// Tasks tangled in several loops are one cycle: fixing it may take more
// than one change, and each task is listed once.
export type BlockedByCycle = readonly ParsedProjectTask[]

// Where an id stands in the search for loops (`loopsOf`)
type Visit = {
  id: string
  // The order it was reached in
  index: number
  // The earliest id it's known to get back to
  low: number
  // Whether its group isn't complete yet
  open: boolean
  links: readonly string[]
  next: number
}

// The groups of ids that can all reach each other through `links` (the
// strongly connected components, by Tarjan's algorithm), lone ids
// included. With its own stack, not recursion: a long chain of tasks must
// not overflow the call stack, since a cycle never stops anything from
// opening.
function loopsOf(links: ReadonlyMap<string, readonly string[]>): string[][] {
  const visits = new Map<string, Visit>()
  const open: Visit[] = []
  const path: Visit[] = []
  const groups: string[][] = []
  const reach = (id: string) => {
    const index = visits.size
    const visit: Visit = {
      id,
      index,
      low: index,
      open: true,
      links: links.get(id) ?? [],
      next: 0,
    }
    visits.set(id, visit)
    open.push(visit)
    path.push(visit)
  }
  // Closes the group `first` starts: everything reached since it
  const closeGroup = (first: Visit) => {
    const group: string[] = []
    for (let visit = open.pop(); visit; visit = open.pop()) {
      visit.open = false
      group.push(visit.id)
      if (visit === first) break
    }
    groups.push(group)
  }

  for (const start of links.keys()) {
    if (visits.has(start)) continue
    reach(start)
    for (let visit = path.at(-1); visit; visit = path.at(-1)) {
      const link = visit.links[visit.next]
      visit.next += 1
      if (link !== undefined) {
        const target = visits.get(link)
        if (target === undefined) reach(link)
        else if (target.open) visit.low = Math.min(visit.low, target.index)
        continue
      }
      path.pop()
      const parent = path.at(-1)
      if (parent !== undefined) parent.low = Math.min(parent.low, visit.low)
      if (visit.low === visit.index) closeGroup(visit)
    }
  }
  return groups
}

// Every `blockedBy` cycle among the project's tasks: all of them, not only
// the links a Graph shows, so its Blockers depths can't hide one. `tasks`
// are the tasks whose files can be read, so an id with no task, or whose
// file can't be read, is never in a cycle: its links aren't known. A
// cancelled task doesn't count, by the Graph's own rule (`isInGraph`), so a
// loop through one isn't a cycle. A cycle whose tasks are all finished is
// left out, since nothing is stuck on it any more; one with any open task
// stays, finished tasks included. The cycles, and the tasks in each, are in
// the order of `tasks`.
export function findBlockedByCycles(
  tasks: readonly ParsedProjectTask[]
): BlockedByCycle[] {
  const counted = tasks.filter(isInGraph)
  const ids = new Set(counted.map((task) => task.task.id))
  const links = new Map(
    counted.map((task) => [
      task.task.id,
      task.content.blockedBy.filter((id) => ids.has(id)),
    ])
  )
  const loopOf = new Map<string, readonly string[]>()
  for (const group of loopsOf(links)) {
    const [only] = group
    const isLoop =
      group.length > 1 ||
      (only !== undefined && links.get(only)?.includes(only) === true)
    if (!isLoop) continue
    for (const id of group) loopOf.set(id, group)
  }
  const cycles = new Map<readonly string[], ParsedProjectTask[]>()
  for (const task of counted) {
    const loop = loopOf.get(task.task.id)
    if (loop === undefined) continue
    const cycle = cycles.get(loop)
    if (cycle === undefined) cycles.set(loop, [task])
    else cycle.push(task)
  }
  return [...cycles.values()].filter((cycle) =>
    cycle.some((task) => task.content.status !== 'finished')
  )
}

// The cycles a Graph pane warns about: those with a task on its graph, so
// the warning is about what the pane shows (`graph` is `undefined` with no
// root, or one that's gone or unreadable: no warning). The one place that
// decides it: to warn about other cycles too, change this; the view draws
// what it returns, whatever the pane shows.
export function cyclesToWarnAbout(
  cycles: readonly BlockedByCycle[],
  graph: TaskGraph | undefined
): readonly BlockedByCycle[] {
  if (graph === undefined) return []
  const shown = new Set(
    graph.nodes.filter((node) => node.kind === 'task').map((node) => node.id)
  )
  return cycles.filter((cycle) => cycle.some((task) => shown.has(task.task.id)))
}

// The warning's message, short enough for one line in a pane at its
// minimum width, leaving room for the tasks
export function cycleWarningMessage(cycles: readonly BlockedByCycle[]): string {
  if (cycles.length > 1) {
    return `${String(cycles.length)} cycles: these tasks can never be finished`
  }
  return cycles[0]?.length === 1
    ? 'This task blocks itself, so it can never be finished'
    : 'Cycle: these tasks can never be finished'
}
