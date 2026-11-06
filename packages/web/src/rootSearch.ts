import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'
import { isInGraph } from '@monorepo/web/src/taskGraph'

// The logic of the Graph's root picker (`components/RootCombobox.tsx`), a
// combobox listing the tasks whose title matches what's typed. Pure, for
// the tests.

// The tasks the Graph can show (`isInGraph`) whose title contains `text`,
// ignoring case and the spaces around it, in the order given (the board's:
// newest first). Nothing typed lists all of them.
export function matchTasks(
  tasks: readonly ParsedProjectTask[],
  text: string
): readonly ParsedProjectTask[] {
  const typed = text.trim().toLocaleLowerCase()
  return tasks.filter(
    (task) =>
      isInGraph(task) && task.content.title.toLocaleLowerCase().includes(typed)
  )
}

// The option the arrow keys move to, of `count`: the next one (`step` 1,
// down) or the previous one (-1, up), wrapping around the ends. With none
// active yet, down goes to the first and up to the last. `undefined` when
// there are no options.
export function moveActive(
  count: number,
  active: number | undefined,
  step: 1 | -1
): number | undefined {
  if (count === 0) return undefined
  if (active === undefined) return step === 1 ? 0 : count - 1
  return (((active + step) % count) + count) % count
}
