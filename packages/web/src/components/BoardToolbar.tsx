import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { flushSync } from 'react-dom'
import { BOARD_FIELD_IDS, BOARD_FIELDS } from '@monorepo/web/src/boardFields'
import type { BoardFieldId } from '@monorepo/web/src/boardFields'
import type { BoardFilter } from '@monorepo/web/src/boardFilters'
import { chooseColumns, chooseSections } from '@monorepo/web/src/boardGrouping'
import type { BoardLayout } from '@monorepo/web/src/boardLayout'
import {
  useBoardGrouping,
  useBoardLayout,
  useCardSubtitle,
} from '@monorepo/web/src/boardLayout'
import {
  CHIP_MIN_WIDTH,
  fitToolbar,
  RIGHT_CONTROLS,
  ROOMIEST_STEP,
} from '@monorepo/web/src/boardToolbarFit'
import type {
  RightControl,
  ToolbarStep,
  ToolbarWidths,
} from '@monorepo/web/src/boardToolbarFit'
import {
  SUBTITLE_ITEM_IDS,
  SUBTITLE_ITEMS,
} from '@monorepo/web/src/cardSubtitle'
import type { SubtitleItemId } from '@monorepo/web/src/cardSubtitle'
import {
  BoardFilters,
  FilterButtonContent,
  FilterChip,
  ResetButton,
} from '@monorepo/web/src/components/BoardFilters'
import { DropdownMenu } from '@monorepo/web/src/components/DropdownMenu'
import type { DropdownItem } from '@monorepo/web/src/components/DropdownMenu'
import { ChartBarFill } from '@monorepo/web/src/components/icons/ChartBarFill'
import { Chevron } from '@monorepo/web/src/components/icons/Chevron'
import { Ellipsis } from '@monorepo/web/src/components/icons/Ellipsis'
import { Eye } from '@monorepo/web/src/components/icons/Eye'
import { RectangleGrid1x2Fill } from '@monorepo/web/src/components/icons/RectangleGrid1x2Fill'
import { RectangleSplit1x3 } from '@monorepo/web/src/components/icons/RectangleSplit1x3'
import { RectangleSplit3x1 } from '@monorepo/web/src/components/icons/RectangleSplit3x1'
import {
  Popover,
  popoverTriggerClass,
} from '@monorepo/web/src/components/Popover'
import { SegmentedControl } from '@monorepo/web/src/components/SegmentedControl'
import type { SegmentedOption } from '@monorepo/web/src/components/SegmentedControl'
import { CONTROL_ICON } from '@monorepo/web/src/controls'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'

// The board view's controls row, under its pane's header: the controls
// that change what the board shows. The filters at the left end, then, on
// the right, the grouping selectors (dropdowns), the layout switcher and
// the cards' subtitle picker (the eye). Always one line: as the pane
// narrows, the row takes more compact steps (`boardToolbarFit.ts`, which
// picks one from the controls' measured widths): the selectors drop their
// names (keeping their icons) and the filter chips are cut short, then
// the chips go into the Filter button, then the controls at the right end
// all go into the More (…) menu. Add new board controls here, and say how
// they compact: a step of their own in `boardToolbarFit.ts`, or one of its
// `RIGHT_CONTROLS`, which go into More with the others.
export function BoardToolbar({
  tasks,
  filters,
  onFiltersChange,
}: {
  // All the board's tasks, before the filters
  tasks: readonly ParsedProjectTask[]
  filters: readonly BoardFilter<BoardFieldId>[]
  onFiltersChange: (filters: readonly BoardFilter<BoardFieldId>[]) => void
}) {
  const row = useRef<HTMLDivElement>(null)
  const measures = useRef<HTMLDivElement>(null)
  const { grouping } = useBoardGrouping()
  const widths = useToolbarWidths(row, measures, [filters, grouping])
  const step: ToolbarStep =
    widths === undefined ? ROOMIEST_STEP : fitToolbar(widths)
  const compact = step.selectors === 'compact'

  return (
    <div ref={row} className="relative flex items-center gap-3">
      {/* Every field the board can group by is a filter's dimension */}
      <BoardFilters
        fields={BOARD_FIELDS}
        fieldIds={BOARD_FIELD_IDS}
        tasks={tasks}
        filters={filters}
        onChange={onFiltersChange}
        chips={step.chips}
        chipMinWidths={(widths?.chips ?? []).map((width) =>
          Math.min(width, CHIP_MIN_WIDTH)
        )}
      />
      <div className="ml-auto flex shrink-0 items-center gap-2">
        {step.more ? (
          <MoreControls controls={RIGHT_CONTROLS} />
        ) : (
          RIGHT_CONTROLS.map((control) => (
            <RightControlView
              key={control}
              control={control}
              compact={compact}
            />
          ))
        )}
      </div>
      <Measures ref={measures} filters={filters} />
    </div>
  )
}

// The widths `fitToolbar` needs: the row's, and every control's in each
// of its forms, read from `Measures`. Read whenever the row or a measured
// control changes size (a divider dragged, the window resized, a font
// loaded) and whenever `content` (what the measured controls show)
// changes, before the browser paints, so the row never shows a step that
// doesn't fit. `undefined` until the first reading, also before the first
// paint.
function useToolbarWidths(
  row: RefObject<HTMLDivElement | null>,
  measures: RefObject<HTMLDivElement | null>,
  content: readonly unknown[]
): ToolbarWidths | undefined {
  const [widths, setWidths] = useState<ToolbarWidths | undefined>(undefined)
  useLayoutEffect(() => {
    const rowElement = row.current
    const measuresElement = measures.current
    if (rowElement === null || measuresElement === null) return
    // A resize observer reports every element it starts observing, and
    // every change of size after that, before the browser paints
    const observer = new ResizeObserver(() => {
      const next = readWidths(rowElement, measuresElement)
      // Otherwise React renders after the paint, showing the old step for
      // a frame
      // eslint-disable-next-line @eslint-react/dom/no-flush-sync
      flushSync(() => {
        setWidths((current) =>
          current !== undefined &&
          JSON.stringify(current) === JSON.stringify(next)
            ? current
            : next
        )
      })
    })
    observer.observe(rowElement)
    measuresElement.querySelectorAll('[data-measure]').forEach((element) => {
      observer.observe(element)
    })
    return () => {
      observer.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row, measures, ...content])
  return widths
}

function readWidths(row: HTMLElement, measures: HTMLElement): ToolbarWidths {
  const all = (name: string) =>
    Array.from(
      measures.querySelectorAll(`[data-measure="${name}"]`),
      (element) => element.getBoundingClientRect().width
    )
  const one = (name: string) => all(name)[0] ?? 0
  return {
    available: row.getBoundingClientRect().width,
    filter: one('filter'),
    filterCollapsed: one('filter-collapsed'),
    chips: all('chip'),
    reset: one('reset'),
    columns: { full: one('columns-full'), compact: one('columns-compact') },
    sections: { full: one('sections-full'), compact: one('sections-compact') },
    layout: one('layout'),
    subtitle: one('subtitle'),
    more: one('more'),
  }
}

// Every control of the row in every form it can take, drawn as in the row
// but hidden, so `useToolbarWidths` can measure them whatever the row
// shows. Inert: nothing here can be focused, clicked or heard.
function Measures({
  ref,
  filters,
}: {
  ref: RefObject<HTMLDivElement | null>
  filters: readonly BoardFilter<BoardFieldId>[]
}) {
  const { grouping } = useBoardGrouping()
  const ignore = () => undefined
  return (
    <div
      aria-hidden="true"
      inert
      className="pointer-events-none invisible absolute top-0 left-0 h-0 w-full overflow-hidden"
    >
      <div ref={ref} className="flex w-max items-start">
        <Measure name="filter">
          <span className={popoverTriggerClass}>
            <FilterButtonContent count={0} />
          </span>
        </Measure>
        <Measure name="filter-collapsed">
          <span className={popoverTriggerClass}>
            <FilterButtonContent count={filters.length} />
          </span>
        </Measure>
        {filters.map((filter) => (
          <Measure key={filter.field} name="chip">
            <FilterChip
              field={BOARD_FIELDS[filter.field]}
              condition={filter.condition}
              open={false}
              onEdit={ignore}
              onRemove={ignore}
            />
          </Measure>
        ))}
        <Measure name="reset">
          <ResetButton onReset={ignore} />
        </Measure>
        {(['full', 'compact'] as const).map((form) => (
          <Fragment key={form}>
            <Measure name={`columns-${form}`}>
              <span className={popoverTriggerClass}>
                <SelectorText
                  selector="columns"
                  value={columnsValue(grouping.columns)}
                  compact={form === 'compact'}
                />
              </span>
            </Measure>
            <Measure name={`sections-${form}`}>
              <span className={popoverTriggerClass}>
                <SelectorText
                  selector="sections"
                  value={sectionsValue(grouping.sections)}
                  compact={form === 'compact'}
                />
              </span>
            </Measure>
          </Fragment>
        ))}
        <Measure name="layout">
          <SegmentedControl
            label="Board layout"
            options={layouts}
            value="horizontal"
            onChange={ignore}
          />
        </Measure>
        <Measure name="subtitle">
          <span className={popoverTriggerClass}>
            <Eye className={CONTROL_ICON} />
          </span>
        </Measure>
        <Measure name="more">
          <span className={popoverTriggerClass}>
            <Ellipsis className={CONTROL_ICON} />
          </span>
        </Measure>
      </div>
    </div>
  )
}

function Measure({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div data-measure={name} className="flex">
      {children}
    </div>
  )
}

// A control at the right end of the row (or in More), by name
function RightControlView({
  control,
  compact,
}: {
  control: RightControl
  compact: boolean
}) {
  switch (control) {
    case 'columns':
      return <ColumnsSelector compact={compact} />
    case 'sections':
      return <SectionsSelector compact={compact} />
    case 'layout':
      return <LayoutSwitcher />
    case 'subtitle':
      return <SubtitlePicker />
  }
}

// The names of the controls in the More menu, next to each
const RIGHT_CONTROL_NAMES: Readonly<Record<RightControl, string>> = {
  columns: 'Columns',
  sections: 'Sections',
  layout: 'Layout',
  subtitle: 'Card subtitle',
}

// The More (…) button at the right end of the row, when the controls
// there don't fit: a panel with all of them, each named, working as in
// the row (their menus open from the panel; Escape closes one level at a
// time). It takes the focus on its first control when it opens.
function MoreControls({ controls }: { controls: readonly RightControl[] }) {
  const [open, setOpen] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    panel.current
      ?.querySelector<HTMLElement>('button:not([disabled]), input:checked')
      ?.focus()
  }, [open])

  return (
    <Popover
      label="More board controls"
      open={open}
      onDismiss={() => {
        setOpen(false)
      }}
      align="end"
      width="w-max"
    >
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="More board controls"
        title="More board controls"
        onClick={() => {
          setOpen(!open)
        }}
        className={popoverTriggerClass}
      >
        <Ellipsis className={CONTROL_ICON} />
      </button>
      <div
        ref={panel}
        className="grid grid-cols-[auto_auto] items-center gap-x-4 gap-y-1.5 p-1"
      >
        {controls.map((control) => (
          <Fragment key={control}>
            {/* The control says its own name to screen readers */}
            <span aria-hidden="true" className="text-xs text-label-secondary">
              {RIGHT_CONTROL_NAMES[control]}
            </span>
            <div className="flex justify-end">
              <RightControlView control={control} compact />
            </div>
          </Fragment>
        ))}
      </div>
    </Popover>
  )
}

// No sections, in the Sections menu. The space keeps it apart from every
// field id (a key of `BOARD_FIELDS`, a plain word).
const NONE = ' none'

function columnsValue(columns: BoardFieldId): string {
  return BOARD_FIELDS[columns].name
}

function sectionsValue(sections: BoardFieldId | null): string {
  return sections === null ? 'None' : BOARD_FIELDS[sections].name
}

// The Columns selector, a dropdown (`DropdownMenu`) of every field of
// `BOARD_FIELDS`. Choosing the sections' field swaps the two
// (`chooseColumns`).
function ColumnsSelector({ compact }: { compact: boolean }) {
  const { grouping, setGrouping } = useBoardGrouping()
  const value = columnsValue(grouping.columns)
  const items = BOARD_FIELD_IDS.map(
    (id): DropdownItem<BoardFieldId> => ({
      value: id,
      label: BOARD_FIELDS[id].name,
    })
  )
  return (
    <DropdownMenu
      label="Columns"
      trigger={
        <SelectorText selector="columns" value={value} compact={compact} />
      }
      triggerLabel={compact ? `Columns: ${value}` : undefined}
      items={items}
      selection={{
        mode: 'one',
        value: grouping.columns,
        onChange: (id) => {
          setGrouping(chooseColumns(grouping, id))
        },
      }}
      align="end"
    />
  )
}

// The Sections selector: every field of `BOARD_FIELDS`, plus None. The
// field the columns use is disabled.
function SectionsSelector({ compact }: { compact: boolean }) {
  const { grouping, setGrouping } = useBoardGrouping()
  const value = sectionsValue(grouping.sections)
  const items: DropdownItem<BoardFieldId | typeof NONE>[] = [
    ...BOARD_FIELD_IDS.map((id) => ({
      value: id,
      label: BOARD_FIELDS[id].name,
      disabled: id === grouping.columns,
      disabledTitle: 'Used by the columns',
    })),
    { value: NONE, label: 'None' },
  ]
  return (
    <DropdownMenu
      label="Sections"
      trigger={
        <SelectorText selector="sections" value={value} compact={compact} />
      }
      triggerLabel={compact ? `Sections: ${value}` : undefined}
      items={items}
      selection={{
        mode: 'one',
        value: grouping.sections ?? NONE,
        onChange: (id) => {
          setGrouping(chooseSections(grouping, id === NONE ? null : id))
        },
      }}
      align="end"
    />
  )
}

// A selector's button: its icon, its name as quiet text, the current
// choice and a chevron ("▥ Columns: Status", then the chevron).
// `compact`, without the name (the button's tooltip and accessible name
// keep it).
function SelectorText({
  selector,
  value,
  compact,
}: {
  selector: 'columns' | 'sections'
  value: string
  compact: boolean
}) {
  const Icon = selector === 'columns' ? ChartBarFill : RectangleGrid1x2Fill
  return (
    <>
      <Icon className={`${CONTROL_ICON} text-label-secondary`} />
      {!compact && (
        <span className="text-label-secondary">
          {selector === 'columns' ? 'Columns' : 'Sections'}:
        </span>
      )}
      {value}
      <Chevron direction="down" className="size-3 text-label-secondary" />
    </>
  )
}

const layouts: readonly SegmentedOption<BoardLayout>[] = [
  {
    value: 'horizontal',
    label: 'Horizontal',
    icon: <RectangleSplit3x1 className={CONTROL_ICON} />,
  },
  {
    value: 'vertical',
    label: 'Vertical',
    icon: <RectangleSplit1x3 className={CONTROL_ICON} />,
  },
]

const subtitleItems = SUBTITLE_ITEM_IDS.map(
  (id): DropdownItem<SubtitleItemId> => ({
    value: id,
    label: SUBTITLE_ITEMS[id].name,
  })
)

// The eye button, right after the layout switcher: a menu of every
// subtitle item (`SUBTITLE_ITEMS`), each toggled on or off for every card
// at once. It stays open while toggling, so several go in one go.
function SubtitlePicker() {
  const { subtitle, setSubtitle } = useCardSubtitle()
  return (
    <DropdownMenu
      label="Card subtitle"
      trigger={<Eye className={CONTROL_ICON} />}
      triggerLabel="Card subtitle"
      items={subtitleItems}
      selection={{ mode: 'many', values: subtitle, onChange: setSubtitle }}
      align="end"
    />
  )
}

function LayoutSwitcher() {
  const { layout, setLayout } = useBoardLayout()
  return (
    <SegmentedControl
      label="Board layout"
      options={layouts}
      value={layout}
      onChange={setLayout}
    />
  )
}
