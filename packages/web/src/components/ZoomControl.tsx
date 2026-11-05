import { DropdownMenu } from '@monorepo/web/src/components/DropdownMenu'
import type { DropdownItem } from '@monorepo/web/src/components/DropdownMenu'
import { Chevron } from '@monorepo/web/src/components/icons/Chevron'
import { Minus } from '@monorepo/web/src/components/icons/Minus'
import { Plus } from '@monorepo/web/src/components/icons/Plus'
import { CONTROL_ICON, CONTROL_SQUARE } from '@monorepo/web/src/controls'
import { canZoom, formatZoom } from '@monorepo/web/src/graphZoom'

// What the zoom controls do: a step out or in (around the view's middle),
// fit the whole graph in the pane, or go back to 100%
export type ZoomAction = 'in' | 'out' | 'fit' | 'actual'

// The zoom out and zoom in buttons: icon-only squares of the controls'
// one size, filled like the dropdown triggers next to them
export const zoomButtonClass = `flex ${CONTROL_SQUARE} shrink-0 items-center justify-center rounded-md bg-fill text-label hover:bg-fill/70 focus-visible:outline-2 focus-visible:outline-system-blue disabled:text-label-tertiary disabled:hover:bg-fill`

// The gap between the zoom out button, the level and the zoom in button:
// tighter than between controls, so they read as one control
export const ZOOM_GAP = 'gap-0.5'

// The Graph's zoom controls, in its controls row before the eye: zoom
// out, the zoom level (a menu with Fit and 100%), zoom in. `folded`, for
// a narrow row: only the level, its menu offering Zoom in and Zoom out
// too. Every control works from the keyboard. `canFit`: there's a graph
// to fit (the other actions just set the zoom without one).
export function ZoomControl({
  zoom,
  canFit,
  folded,
  onAction,
}: {
  zoom: number
  canFit: boolean
  folded: boolean
  onAction: (action: ZoomAction) => void
}) {
  const items: DropdownItem<ZoomAction>[] = [
    ...(folded
      ? [
          {
            value: 'in' as const,
            label: 'Zoom in',
            disabled: !canZoom(zoom, 'in'),
            disabledTitle: 'Zoomed in all the way',
          },
          {
            value: 'out' as const,
            label: 'Zoom out',
            disabled: !canZoom(zoom, 'out'),
            disabledTitle: 'Zoomed out all the way',
          },
        ]
      : []),
    {
      value: 'fit',
      label: 'Fit',
      disabled: !canFit,
      disabledTitle: 'No graph to fit',
    },
    { value: 'actual', label: '100%' },
  ]
  const level = (
    <DropdownMenu<ZoomAction | 'none'>
      label="Zoom"
      trigger={<ZoomLevel zoom={zoom} />}
      triggerLabel={`Zoom: ${formatZoom(zoom)}`}
      items={items}
      // 100% is checked at 100%; nothing else is ever checked
      selection={{
        mode: 'one',
        value: zoom === 1 ? 'actual' : 'none',
        onChange: (value) => {
          if (value !== 'none') onAction(value)
        },
      }}
      align="end"
    />
  )
  if (folded) return <div className="shrink-0">{level}</div>

  return (
    <div role="group" aria-label="Zoom" className={`flex ${ZOOM_GAP}`}>
      <button
        type="button"
        aria-label="Zoom out"
        title="Zoom out"
        disabled={!canZoom(zoom, 'out')}
        onClick={() => {
          onAction('out')
        }}
        className={zoomButtonClass}
      >
        <Minus className={CONTROL_ICON} />
      </button>
      {level}
      <button
        type="button"
        aria-label="Zoom in"
        title="Zoom in"
        disabled={!canZoom(zoom, 'in')}
        onClick={() => {
          onAction('in')
        }}
        className={zoomButtonClass}
      >
        <Plus className={CONTROL_ICON} />
      </button>
    </div>
  )
}

// The zoom level's button content: the percentage, as wide as the widest
// one ("200%"), so the row doesn't shift as the zoom changes, and a
// chevron
export function ZoomLevel({ zoom }: { zoom: number }) {
  return (
    <>
      <span className="w-8 text-center tabular-nums">{formatZoom(zoom)}</span>
      <Chevron direction="down" className="size-3 text-label-secondary" />
    </>
  )
}
