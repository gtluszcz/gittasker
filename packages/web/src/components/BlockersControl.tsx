import { useEffect, useRef, useState } from 'react'
import { ResetButton } from '@monorepo/web/src/components/BoardFilters'
import { Link } from '@monorepo/web/src/components/icons/Link'
import {
  Popover,
  popoverTriggerClass,
} from '@monorepo/web/src/components/Popover'
import { SegmentedControl } from '@monorepo/web/src/components/SegmentedControl'
import type { SegmentedOption } from '@monorepo/web/src/components/SegmentedControl'
import { CONTROL_ICON } from '@monorepo/web/src/controls'
import {
  BLOCKER_WAYS,
  changedBlockerDepths,
  DEFAULT_BLOCKER_DEPTHS,
  DEPTHS,
  describeBlockerDepths,
} from '@monorepo/web/src/graphBlockers'
import type {
  BlockerDepths,
  DepthChoice,
} from '@monorepo/web/src/graphBlockers'

const depthOptions = DEPTHS.map(
  ({ value, label }): SegmentedOption<DepthChoice> => ({ value, label })
)

// What the panel's depths count
const STEPS_LABEL = 'Steps from the root task'

// The Graph's Blockers control, in its controls row between the root
// combobox and the zoom controls: a button that opens a panel (a `Popover`,
// dialog "Blockers") setting how far the graph goes each way from the root
// (`graphBlockers.ts`). Every change applies at once. The button says how
// many depths differ from the start ("Blockers · 2"), and its tooltip says
// what they are; the panel's Reset goes back to the start. `compact`: the
// button shows only its icon (and the count), for a narrow row.
export function BlockersControl({
  depths,
  onChange,
  compact,
}: {
  depths: BlockerDepths
  onChange: (depths: BlockerDepths) => void
  compact: boolean
}) {
  const [open, setOpen] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  // The panel takes the focus on its first control (the checked depth)
  // when it opens
  useEffect(() => {
    if (!open) return
    panel.current?.querySelector<HTMLElement>('input:checked')?.focus()
  }, [open])
  const changed = changedBlockerDepths(depths)

  return (
    <Popover
      label="Blockers"
      open={open}
      onDismiss={() => {
        setOpen(false)
      }}
      align="end"
      width="w-max"
      className="shrink-0"
    >
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={blockersButtonName(changed)}
        title={`Blockers. ${describeBlockerDepths(depths)}`}
        onClick={() => {
          setOpen(!open)
        }}
        className={popoverTriggerClass}
      >
        <BlockersButtonContent changed={changed} compact={compact} />
      </button>
      <div ref={panel} className="flex flex-col gap-1.5 p-1">
        {/* Each control says its own name to screen readers */}
        <p aria-hidden="true" className="text-xs text-label-secondary">
          {STEPS_LABEL}
        </p>
        <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5">
          {BLOCKER_WAYS.map(({ way, label }) => (
            <div key={way} className="contents">
              <span aria-hidden="true" className="text-xs text-label">
                {label}
              </span>
              <SegmentedControl
                label={`${label}: ${STEPS_LABEL}`}
                options={depthOptions}
                value={depths[way]}
                onChange={(depth) => {
                  onChange({ ...depths, [way]: depth })
                }}
              />
            </div>
          ))}
        </div>
        <div className="mt-0.5 flex justify-end">
          <ResetButton
            disabled={changed === 0}
            onReset={() => {
              onChange(DEFAULT_BLOCKER_DEPTHS)
            }}
          />
        </div>
      </div>
    </Popover>
  )
}

// The button's accessible name when its content doesn't say it all: the
// count read as words ("Blockers, 2 changed")
function blockersButtonName(changed: number): string {
  return changed === 0 ? 'Blockers' : `Blockers, ${String(changed)} changed`
}

// The Blockers button's content: the link symbol, its name (not `compact`)
// and, when depths differ from the start, how many ("· 2"). The row
// measures it in both forms.
export function BlockersButtonContent({
  changed,
  compact,
}: {
  changed: number
  compact: boolean
}) {
  return (
    <>
      <Link className={CONTROL_ICON} />
      {!compact && 'Blockers'}
      {changed > 0 && <span className="text-label-secondary">· {changed}</span>}
    </>
  )
}
