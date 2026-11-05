import { useRef } from 'react'
import type { RefObject } from 'react'
import {
  LinksButtonContent,
  LinksControl,
} from '@monorepo/web/src/components/LinksControl'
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
import { Eye } from '@monorepo/web/src/components/icons/Eye'
import { CONTROL_ICON } from '@monorepo/web/src/controls'
import { changedLinkSettings } from '@monorepo/web/src/graphLinks'
import type { GraphLinkSettings } from '@monorepo/web/src/graphLinks'
import {
  fitGraphToolbar,
  ROOMIEST_GRAPH_STEP,
} from '@monorepo/web/src/graphToolbarFit'
import type { GraphToolbarWidths } from '@monorepo/web/src/graphToolbarFit'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'

// The Graph view's controls row, under its pane's header: the root
// combobox, then, at the right end, the Links control, the zoom controls
// and the eye. Always one line: the combobox takes the free space (at
// most 24rem) and shrinks first, down to `ROOT_MIN_WIDTH`; past that, the
// row takes more compact steps (`graphToolbarFit.ts`, which picks one
// from the controls' measured widths): the Links button keeps only its
// icon, then the zoom controls fold into their level's menu. A new
// control here says how it compacts there, and is measured in
// `GraphMeasures`.
export function GraphToolbar({
  tasks,
  root,
  onPickRoot,
  links,
  onLinksChange,
  zoom,
  canFit,
  onZoom,
}: {
  tasks: readonly ParsedProjectTask[]
  // The root's task, if one is picked and it's there
  root: ParsedProjectTask | undefined
  // A task's id, or `undefined` to clear the root
  onPickRoot: (root: string | undefined) => void
  links: GraphLinkSettings
  onLinksChange: (links: GraphLinkSettings) => void
  zoom: number
  // There's a graph to fit
  canFit: boolean
  onZoom: (action: ZoomAction) => void
}) {
  const row = useRef<HTMLDivElement>(null)
  const measures = useRef<HTMLDivElement>(null)
  const changed = changedLinkSettings(links)
  const widths = useControlWidths(row, measures, readWidths, [changed])
  const step =
    widths === undefined ? ROOMIEST_GRAPH_STEP : fitGraphToolbar(widths)

  return (
    // `gap-3` and `gap-2` are `GROUP_GAP` and `CONTROL_GAP`
    <div ref={row} className="relative flex items-center gap-3">
      <RootCombobox
        tasks={tasks}
        root={root}
        onPick={onPickRoot}
        onClear={() => {
          onPickRoot(undefined)
        }}
      />
      <div className="ml-auto flex shrink-0 items-center gap-2">
        <LinksControl
          settings={links}
          onChange={onLinksChange}
          compact={step.links === 'icon'}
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

// The widths `fitGraphToolbar` needs, read from `GraphMeasures`
function readWidths(
  row: HTMLElement,
  measures: HTMLElement
): GraphToolbarWidths {
  const one = (name: string) => measuredWidth(measures, name)
  return {
    available: row.getBoundingClientRect().width,
    links: { full: one('links-full'), icon: one('links-icon') },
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
      {(['full', 'icon'] as const).map((form) => (
        <Measure key={form} name={`links-${form}`}>
          <span className={popoverTriggerClass}>
            <LinksButtonContent changed={changed} compact={form === 'icon'} />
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
