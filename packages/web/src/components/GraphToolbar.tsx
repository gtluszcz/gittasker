import { useLayoutEffect, useRef } from 'react'
import type { RefObject } from 'react'
import {
  BlockersButtonContent,
  BlockersControl,
} from '@monorepo/web/src/components/BlockersControl'
import {
  Measure,
  Measures,
  measuredWidth,
  useControlWidths,
} from '@monorepo/web/src/components/Measures'
import { popoverTriggerClass } from '@monorepo/web/src/components/Popover'
import { RootCombobox } from '@monorepo/web/src/components/RootCombobox'
import { SubtitlePicker } from '@monorepo/web/src/components/SubtitlePicker'
import {
  ZOOM_GAP,
  zoomButtonClass,
  ZoomControl,
  ZoomLevel,
} from '@monorepo/web/src/components/ZoomControl'
import type { ZoomAction } from '@monorepo/web/src/components/ZoomControl'
import { Chevron } from '@monorepo/web/src/components/icons/Chevron'
import { Eye } from '@monorepo/web/src/components/icons/Eye'
import { CONTROL_ICON } from '@monorepo/web/src/controls'
import { changedBlockerDepths } from '@monorepo/web/src/graphBlockers'
import type { BlockerDepths } from '@monorepo/web/src/graphBlockers'
import {
  fitGraphToolbar,
  ROOMIEST_GRAPH_STEP,
} from '@monorepo/web/src/graphToolbarFit'
import type { GraphToolbarWidths } from '@monorepo/web/src/graphToolbarFit'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'

// The Graph view's controls row, under its pane's header: Back and
// Forward through the pane's roots (always in the row), the root
// combobox, then, at the right end, the Blockers control, the zoom controls
// and the eye. Always one line: the combobox takes the free space (at
// most 24rem) and shrinks first, down to `ROOT_MIN_WIDTH`; past that, the
// row takes more compact steps (`graphToolbarFit.ts`, which picks one
// from the controls' measured widths): the Blockers button keeps only its
// icon, then the zoom controls fold into their level's menu. A new
// control here says how it compacts there, and is measured in
// `GraphMeasures`.
export function GraphToolbar({
  back,
  forward,
  onBack,
  onForward,
  tasks,
  root,
  onPickRoot,
  blockers,
  onBlockersChange,
  zoom,
  canFit,
  onZoom,
}: {
  // Where Back and Forward go (a task's title, its id, or "no root"), or
  // `undefined` when there's nothing that way
  back: string | undefined
  forward: string | undefined
  onBack: () => void
  onForward: () => void
  tasks: readonly ParsedProjectTask[]
  // The root's task, if one is picked and it's there
  root: ParsedProjectTask | undefined
  // A task's id, or `undefined` to clear the root
  onPickRoot: (root: string | undefined) => void
  blockers: BlockerDepths
  onBlockersChange: (blockers: BlockerDepths) => void
  zoom: number
  // There's a graph to fit
  canFit: boolean
  onZoom: (action: ZoomAction) => void
}) {
  const row = useRef<HTMLDivElement>(null)
  const measures = useRef<HTMLDivElement>(null)
  const changed = changedBlockerDepths(blockers)
  const widths = useControlWidths(row, measures, readWidths, [changed])
  const step =
    widths === undefined ? ROOMIEST_GRAPH_STEP : fitGraphToolbar(widths)
  // A Back or Forward button disabled by its own click (the last entry
  // that way) loses the focus to the page: it goes to the other one, or,
  // with both disabled, to the combobox
  const historyButtons = useRef<HTMLDivElement>(null)
  const refocus = useRef(false)
  useLayoutEffect(() => {
    if (!refocus.current) return
    refocus.current = false
    const active = document.activeElement
    if (
      active instanceof HTMLButtonElement &&
      !active.disabled &&
      historyButtons.current?.contains(active)
    ) {
      return
    }
    const next =
      historyButtons.current?.querySelector<HTMLElement>(
        'button:not(:disabled)'
      ) ?? row.current?.querySelector<HTMLElement>('[role="combobox"]')
    next?.focus()
  }, [back, forward])

  return (
    // `gap-3` and `gap-2` are `GROUP_GAP` and `CONTROL_GAP`
    <div ref={row} className="relative flex items-center gap-3">
      <div ref={historyButtons} className={`flex shrink-0 ${ZOOM_GAP}`}>
        <HistoryButton
          direction="back"
          target={back}
          onClick={() => {
            refocus.current = true
            onBack()
          }}
        />
        <HistoryButton
          direction="forward"
          target={forward}
          onClick={() => {
            refocus.current = true
            onForward()
          }}
        />
      </div>
      <RootCombobox
        tasks={tasks}
        root={root}
        onPick={onPickRoot}
        onClear={() => {
          onPickRoot(undefined)
        }}
      />
      <div className="ml-auto flex shrink-0 items-center gap-2">
        <BlockersControl
          depths={blockers}
          onChange={onBlockersChange}
          compact={step.blockers === 'icon'}
        />
        <ZoomControl
          zoom={zoom}
          canFit={canFit}
          folded={step.zoom === 'folded'}
          onAction={onZoom}
        />
        <SubtitlePicker />
      </div>
      <GraphMeasures ref={measures} changed={changed} />
    </div>
  )
}

// Back or Forward through the pane's history of roots, like a browser's:
// an icon-only chevron, like the zoom buttons, named after where it goes,
// disabled when there's nothing that way
function HistoryButton({
  direction,
  target,
  onClick,
}: {
  direction: 'back' | 'forward'
  target: string | undefined
  onClick: () => void
}) {
  const name = direction === 'back' ? 'Back' : 'Forward'
  const label = target === undefined ? name : `${name} to ${target}`
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={target === undefined}
      onClick={onClick}
      className={zoomButtonClass}
    >
      <Chevron
        direction={direction === 'back' ? 'left' : 'right'}
        className={CONTROL_ICON}
      />
    </button>
  )
}

// The widths `fitGraphToolbar` needs, read from `GraphMeasures`
function readWidths(
  row: HTMLElement,
  measures: HTMLElement
): GraphToolbarWidths {
  const one = (name: string) => measuredWidth(measures, name)
  return {
    available: row.getBoundingClientRect().width,
    history: one('history'),
    blockers: { full: one('blockers-full'), icon: one('blockers-icon') },
    zoom: { full: one('zoom-full'), folded: one('zoom-folded') },
    subtitle: one('subtitle'),
  }
}

// The row's controls at the right end in every form they can take,
// drawn as in the row but hidden (`Measures`)
function GraphMeasures({
  ref,
  changed,
}: {
  ref: RefObject<HTMLDivElement | null>
  changed: number
}) {
  return (
    <Measures ref={ref}>
      <Measure name="history">
        <span className={`flex ${ZOOM_GAP}`}>
          <span className={zoomButtonClass} />
          <span className={zoomButtonClass} />
        </span>
      </Measure>
      {(['full', 'icon'] as const).map((form) => (
        <Measure key={form} name={`blockers-${form}`}>
          <span className={popoverTriggerClass}>
            <BlockersButtonContent
              changed={changed}
              compact={form === 'icon'}
            />
          </span>
        </Measure>
      ))}
      <Measure name="zoom-full">
        <span className={`flex ${ZOOM_GAP}`}>
          <span className={zoomButtonClass} />
          <span className={popoverTriggerClass}>
            <ZoomLevel zoom={1} />
          </span>
          <span className={zoomButtonClass} />
        </span>
      </Measure>
      <Measure name="zoom-folded">
        <span className={popoverTriggerClass}>
          <ZoomLevel zoom={1} />
        </span>
      </Measure>
      <Measure name="subtitle">
        <span className={popoverTriggerClass}>
          <Eye className={CONTROL_ICON} />
        </span>
      </Measure>
    </Measures>
  )
}
