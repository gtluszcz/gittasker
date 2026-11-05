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
  SUBTITLE_ITEM_IDS,
  SUBTITLE_ITEMS,
} from '@monorepo/web/src/cardSubtitle'
import type { SubtitleItemId } from '@monorepo/web/src/cardSubtitle'
import { BoardFilters } from '@monorepo/web/src/components/BoardFilters'
import { DropdownMenu } from '@monorepo/web/src/components/DropdownMenu'
import type { DropdownItem } from '@monorepo/web/src/components/DropdownMenu'
import { Chevron } from '@monorepo/web/src/components/icons/Chevron'
import { Eye } from '@monorepo/web/src/components/icons/Eye'
import { RectangleSplit1x3 } from '@monorepo/web/src/components/icons/RectangleSplit1x3'
import { RectangleSplit3x1 } from '@monorepo/web/src/components/icons/RectangleSplit3x1'
import { SegmentedControl } from '@monorepo/web/src/components/SegmentedControl'
import { CONTROL_ICON } from '@monorepo/web/src/controls'
import type { SegmentedOption } from '@monorepo/web/src/components/SegmentedControl'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'

// The board view's controls row, under its pane's header: the controls
// that change what the board shows. The filters at the left end (their
// chips wrap onto more lines), the grouping selectors (dropdowns), the
// layout switcher and the cards' subtitle picker (the eye) on the right,
// in one row (it wraps only when the pane is too narrow for them). Add new
// board controls here.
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
  return (
    <div className="flex flex-wrap items-start gap-x-4 gap-y-1">
      {/* Every field the board can group by is a filter's dimension */}
      <BoardFilters
        fields={BOARD_FIELDS}
        fieldIds={BOARD_FIELD_IDS}
        tasks={tasks}
        filters={filters}
        onChange={onFiltersChange}
      />
      <div className="ml-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
        <GroupingSelectors />
        {/* Side by side, even when the row wraps */}
        <div className="flex items-center gap-2">
          <LayoutSwitcher />
          <SubtitlePicker />
        </div>
      </div>
    </div>
  )
}

// No sections, in the Sections menu. The space keeps it apart from every
// field id (a key of `BOARD_FIELDS`, a plain word).
const NONE = ' none'

// The Columns and Sections selectors, as dropdowns (`DropdownMenu`): every
// field of `BOARD_FIELDS` in both, plus None in Sections. The field the
// columns use is disabled in Sections; choosing the sections' field in
// Columns swaps the two (`chooseColumns`).
function GroupingSelectors() {
  const { grouping, setGrouping } = useBoardGrouping()
  const columnItems = BOARD_FIELD_IDS.map(
    (id): DropdownItem<BoardFieldId> => ({
      value: id,
      label: BOARD_FIELDS[id].name,
    })
  )
  const sectionItems: DropdownItem<BoardFieldId | typeof NONE>[] = [
    ...BOARD_FIELD_IDS.map((id) => ({
      value: id,
      label: BOARD_FIELDS[id].name,
      disabled: id === grouping.columns,
      disabledTitle: 'Used by the columns',
    })),
    { value: NONE, label: 'None' },
  ]
  return (
    <>
      <DropdownMenu
        label="Columns"
        trigger={
          <SelectorText
            name="Columns"
            value={BOARD_FIELDS[grouping.columns].name}
          />
        }
        triggerLabel={undefined}
        items={columnItems}
        selection={{
          mode: 'one',
          value: grouping.columns,
          onChange: (id) => {
            setGrouping(chooseColumns(grouping, id))
          },
        }}
        align="end"
      />
      <DropdownMenu
        label="Sections"
        trigger={
          <SelectorText
            name="Sections"
            value={
              grouping.sections === null
                ? 'None'
                : BOARD_FIELDS[grouping.sections].name
            }
          />
        }
        triggerLabel={undefined}
        items={sectionItems}
        selection={{
          mode: 'one',
          value: grouping.sections ?? NONE,
          onChange: (id) => {
            setGrouping(chooseSections(grouping, id === NONE ? null : id))
          },
        }}
        align="end"
      />
    </>
  )
}

// A selector's button: its name, as quiet text, the current choice and a
// chevron ("Columns: Status", then the chevron)
function SelectorText({ name, value }: { name: string; value: string }) {
  return (
    <>
      <span className="text-label-secondary">{name}:</span>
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
