import type { TaskStatusDto } from '@monorepo/server/src/messages'
import type { BlockedByCycle } from '@monorepo/web/src/blockedByCycles'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'

// Which tasks can be started now, the ones the Graph view marks, so its
// cards show what to do next and what can be done in parallel: the
// "available to unlock" nodes of a tech tree. Pure.

// The statuses of a task that's waiting to be picked up: one in progress
// has been, and a finished or cancelled one never will be
const WAITING: ReadonlySet<TaskStatusDto> = new Set(['backlog', 'to_do'])

// The ids of the unblocked tasks: those waiting to be picked up with
// nothing holding them back. `tasks` are all the project's tasks whose
// files can be read, whatever a graph shows, so a blocker a pane doesn't
// draw still counts, and an id that isn't among them (no such task, or a
// file that can't be read) holds its task back, since it can't be seen to
// be finished. A cancelled blocker holds nothing back, as the Graph reads
// links as if a cancelled task weren't there (`isInGraph`). `cycles` are the
// project's `blockedBy` cycles (`findBlockedByCycles`): their tasks are
// never unblocked, not even one whose blockers all happen to be finished.
export function findUnblockedTasks(
  tasks: readonly ParsedProjectTask[],
  cycles: readonly BlockedByCycle[]
): ReadonlySet<string> {
  const statuses = new Map(
    tasks.map((task) => [task.task.id, task.content.status] as const)
  )
  const inCycle = new Set(cycles.flat().map((task) => task.task.id))
  const holdsBack = (id: string) => {
    const status = statuses.get(id)
    return status !== 'finished' && status !== 'cancelled'
  }
  return new Set(
    tasks
      .filter(
        (task) =>
          WAITING.has(task.content.status) &&
          !inCycle.has(task.task.id) &&
          !task.content.blockedBy.some(holdsBack)
      )
      .map((task) => task.task.id)
  )
}

// The glow a task's card has in the Graph, if any: `unblocked`, it can be
// started now, or `finished`, it's done (the user's words: "change borders
// for shadows")
export type CardMark = 'unblocked' | 'finished'

// A card's mark, from `unblocked`, the ids of the unblocked tasks. A finished
// task is never unblocked, so a card has at most one glow. Placeholders
// aren't tasks, so they never have one.
export function graphCardMark(
  task: ParsedProjectTask,
  unblocked: ReadonlySet<string>
): CardMark | undefined {
  if (task.content.status === 'finished') return 'finished'
  return unblocked.has(task.task.id) ? 'unblocked' : undefined
}

// A marked card's glow, as a shadow's `blur` and `spread`, at 100%, in pixels
export const CARD_GLOW = { blur: 14, spread: 2 }

// The same, on screen, at least. Small, as cards are close together when
// zoomed far out.
export const CARD_GLOW_MIN = { blur: 2, spread: 1 }

// The glow in the graph's units (the drawing is laid out at 100% and scaled
// by `zoom`): it scales with the card, until it reaches `CARD_GLOW_MIN` on
// screen, so the marked cards still stand out when zoomed far out to see the
// whole graph
export function cardGlow(zoom: number): typeof CARD_GLOW {
  return {
    blur: Math.max(CARD_GLOW.blur, CARD_GLOW_MIN.blur / zoom),
    spread: Math.max(CARD_GLOW.spread, CARD_GLOW_MIN.spread / zoom),
  }
}
