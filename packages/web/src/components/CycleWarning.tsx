import { memo, useId, useMemo, useState } from 'react'
import {
  cyclesToWarnAbout,
  cycleWarningMessage,
} from '@monorepo/web/src/blockedByCycles'
import type { BlockedByCycle } from '@monorepo/web/src/blockedByCycles'
import { CopyId } from '@monorepo/web/src/components/CopyId'
import { Chevron } from '@monorepo/web/src/components/icons/Chevron'
import { CONTROL_ICON, CONTROL_SQUARE } from '@monorepo/web/src/controls'
import { selectBlockedByCycles } from '@monorepo/web/src/projectSelectors'
import type { TaskGraph } from '@monorepo/web/src/taskGraph'
import { useProjectSelector } from '@monorepo/web/src/useProject'

// A Graph pane's warning about the `blockedBy` cycles its graph touches
// (`cyclesToWarnAbout`), above the canvas, and nothing at all when there
// are none: what's wrong, then every task of each cycle, shown or not,
// with its full id to copy and its title. Live, like the graph. It takes
// its room from the canvas, at most 3/5 of the pane's content and 12rem,
// the tasks scrolling inside that; its chevron folds them away, leaving
// the message. Folded or not is this component's, never the pane's state.
// Memoized, so a zoom or a pan re-rendering the view doesn't reach it.
export const CycleWarning = memo(function CycleWarning({
  graph,
}: {
  graph: TaskGraph | undefined
}) {
  const allCycles = useProjectSelector(selectBlockedByCycles)
  const cycles = useMemo(
    () => cyclesToWarnAbout(allCycles, graph),
    [allCycles, graph]
  )
  const [folded, setFolded] = useState(false)
  const listId = useId()
  if (cycles.length === 0) return null
  const foldLabel = folded ? 'Show the tasks' : 'Hide the tasks'

  return (
    <section
      aria-label="Blocking cycle warning"
      className="flex max-h-[min(60%,12rem)] shrink-0 flex-col bg-system-red/10 text-xs"
    >
      <div className="flex shrink-0 items-center gap-1 py-0.5 pr-1 pl-2">
        <p role="status" className="min-w-0 flex-1 font-medium text-system-red">
          {cycleWarningMessage(cycles)}
        </p>
        <button
          type="button"
          aria-label={foldLabel}
          aria-expanded={!folded}
          aria-controls={folded ? undefined : listId}
          title={foldLabel}
          onClick={() => {
            setFolded(!folded)
          }}
          className={`flex ${CONTROL_SQUARE} shrink-0 items-center justify-center rounded-md text-label-secondary hover:bg-fill-tertiary focus-visible:outline-2 focus-visible:outline-system-blue active:bg-fill`}
        >
          <Chevron
            direction={folded ? 'down' : 'up'}
            className={CONTROL_ICON}
          />
        </button>
      </div>
      {!folded && (
        <div
          id={listId}
          className="min-h-0 space-y-1 overflow-y-auto px-2 pb-1"
        >
          {cycles.map((cycle, index) => (
            <CycleTasks
              key={cycle[0]?.task.id}
              cycle={cycle}
              // Only several cycles need telling apart
              label={
                cycles.length > 1 ? `Cycle ${String(index + 1)}` : undefined
              }
            />
          ))}
        </div>
      )}
    </section>
  )
})

// One cycle's tasks: the full id, never cut short, and the title, cut
// short, or on its own line when the pane has no room for it beside the id
function CycleTasks({
  cycle,
  label,
}: {
  cycle: BlockedByCycle
  label: string | undefined
}) {
  return (
    <div>
      {label !== undefined && (
        <h3 className="font-medium text-label-secondary">{label}</h3>
      )}
      <ul aria-label={label ?? 'Tasks in the cycle'}>
        {cycle.map(({ task, content }) => (
          <li key={task.id} className="flex flex-wrap items-baseline gap-x-3">
            <CopyId id={task.id} title="Click to copy" className="text-[11px]">
              <span className="font-mono break-all">{task.id}</span>
            </CopyId>
            <span
              title={content.title}
              className="min-w-0 flex-1 basis-24 truncate text-label"
            >
              {content.title}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
