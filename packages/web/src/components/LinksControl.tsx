import { useEffect, useId, useRef, useState } from 'react'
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
  changedLinkSettings,
  DEFAULT_LINK_SETTINGS,
  DEPTHS,
  describeLinkSettings,
  DIRECTIONS,
  LINK_KIND_STYLES,
  STRENGTH_RULE_LABEL,
  strengthHint,
} from '@monorepo/web/src/graphLinks'
import type {
  DepthChoice,
  GraphLinkSettings,
} from '@monorepo/web/src/graphLinks'
import { LINK_STRENGTH } from '@monorepo/web/src/taskGraph'

const depthOptions = DEPTHS.map(
  ({ value, label }): SegmentedOption<DepthChoice> => ({ value, label })
)

// The Graph's Links control, in its controls row between the root
// combobox and the eye: a button that opens a panel (a `Popover`, dialog
// "Links") setting which way the graph follows links and how deep each
// kind goes (`graphLinks.ts`), the kinds strongest first, and whether a
// path may go from a stronger link to a weaker one (a checkbox, with the
// strength order as its hint). Every change applies at once. The button
// says how many settings differ from the start ("Links · 2"), and its
// tooltip says what they are; the panel's Reset goes back to the start.
// `compact`: the button shows only its icon (and the count), for a narrow
// row.
export function LinksControl({
  settings,
  onChange,
  compact,
}: {
  settings: GraphLinkSettings
  onChange: (settings: GraphLinkSettings) => void
  compact: boolean
}) {
  const hintId = useId()
  const [open, setOpen] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  // The panel takes the focus on its first control (the checked
  // direction) when it opens
  useEffect(() => {
    if (!open) return
    panel.current?.querySelector<HTMLElement>('input:checked')?.focus()
  }, [open])
  const changed = changedLinkSettings(settings)

  return (
    <Popover
      label="Links"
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
        aria-label={linksButtonName(changed)}
        title={`Links: ${describeLinkSettings(settings)}`}
        onClick={() => {
          setOpen(!open)
        }}
        className={popoverTriggerClass}
      >
        <LinksButtonContent changed={changed} compact={compact} />
      </button>
      <div ref={panel} className="flex flex-col gap-1.5 p-1">
        {/* Each control says its own name to screen readers */}
        <p aria-hidden="true" className="text-xs text-label-secondary">
          Direction
        </p>
        <SegmentedControl
          label="Direction"
          options={DIRECTIONS}
          value={settings.direction}
          onChange={(direction) => {
            onChange({ ...settings, direction })
          }}
        />
        <p aria-hidden="true" className="mt-1.5 text-xs text-label-secondary">
          Depth
        </p>
        <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5">
          {LINK_STRENGTH.map((kind) => {
            const style = LINK_KIND_STYLES[kind]
            return (
              <div key={kind} className="contents">
                {/* The kind's edge colour: the panel is the graph's legend */}
                <span
                  aria-hidden="true"
                  className="flex items-center gap-2 text-xs text-label"
                >
                  <span
                    className={`h-0.5 w-3.5 shrink-0 rounded-full ${style.background}`}
                  />
                  {style.name}
                </span>
                <SegmentedControl
                  label={`${style.name} depth`}
                  options={depthOptions}
                  value={settings.depth[kind]}
                  onChange={(depth) => {
                    onChange({
                      ...settings,
                      depth: { ...settings.depth, [kind]: depth },
                    })
                  }}
                />
              </div>
            )
          })}
        </div>
        {/* The strength rule, and the order it follows. The hint wraps to
            the panel's width rather than widening it. */}
        <label className="mt-1.5 flex items-center gap-2 text-xs text-label">
          <input
            type="checkbox"
            checked={settings.noWeakerAfterStronger}
            aria-describedby={hintId}
            onChange={(event) => {
              onChange({
                ...settings,
                noWeakerAfterStronger: event.target.checked,
              })
            }}
            className="size-3.5 shrink-0 accent-system-blue"
          />
          {STRENGTH_RULE_LABEL}
        </label>
        <p
          id={hintId}
          className="w-0 min-w-full pl-5.5 text-[11px] text-label-secondary"
        >
          {strengthHint()}
        </p>
        <div className="mt-0.5 flex justify-end">
          <ResetButton
            disabled={changed === 0}
            onReset={() => {
              onChange(DEFAULT_LINK_SETTINGS)
            }}
          />
        </div>
      </div>
    </Popover>
  )
}

// The button's accessible name when its content doesn't say it all: the
// count read as words ("Links, 2 changed")
function linksButtonName(changed: number): string {
  return changed === 0 ? 'Links' : `Links, ${String(changed)} changed`
}

// The Links button's content: the link symbol, its name (not `compact`)
// and, when settings differ from the start, how many ("· 2"). The row
// measures it in both forms.
export function LinksButtonContent({
  changed,
  compact,
}: {
  changed: number
  compact: boolean
}) {
  return (
    <>
      <Link className={CONTROL_ICON} />
      {!compact && 'Links'}
      {changed > 0 && <span className="text-label-secondary">· {changed}</span>}
    </>
  )
}
