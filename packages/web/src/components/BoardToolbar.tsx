import type { ReactNode } from 'react'
import { BOARD_FIELD_IDS, BOARD_FIELDS } from '@monorepo/web/src/boardFields'
import type { BoardFieldId } from '@monorepo/web/src/boardFields'
import { chooseColumns, chooseSections } from '@monorepo/web/src/boardGrouping'
import type { BoardLayout } from '@monorepo/web/src/boardLayout'
import { useBoardGrouping, useBoardLayout } from '@monorepo/web/src/boardLayout'
import { RectangleSplit1x3 } from '@monorepo/web/src/components/icons/RectangleSplit1x3'
import { RectangleSplit3x1 } from '@monorepo/web/src/components/icons/RectangleSplit3x1'
import { SegmentedControl } from '@monorepo/web/src/components/SegmentedControl'
import type { SegmentedOption } from '@monorepo/web/src/components/SegmentedControl'

// The row above the board, on the project page: the controls that change
// what the board shows, on the right, in one row (it wraps only when the
// window is too narrow for them). Add new board controls here.
export function BoardToolbar() {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-end gap-x-5 gap-y-2">
      <GroupingSelectors />
      <LayoutSwitcher />
    </div>
  )
}

// A selector with its name in front, as quiet text
function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span aria-hidden className="text-[13px] text-label-secondary">
        {label}
      </span>
      {children}
    </div>
  )
}

// No sections, in the Sections selector. The space keeps it apart from
// every field id (a key of `BOARD_FIELDS`, a plain word).
const NONE = ' none'

// The Columns and Sections selectors: every field of `BOARD_FIELDS` in
// both, plus None in Sections. The field the columns use is disabled in
// Sections; choosing the sections' field in Columns swaps the two
// (`chooseColumns`).
function GroupingSelectors() {
  const { grouping, setGrouping } = useBoardGrouping()
  const columnOptions = BOARD_FIELD_IDS.map(
    (id): SegmentedOption<BoardFieldId> => ({
      value: id,
      label: BOARD_FIELDS[id].name,
    })
  )
  const sectionOptions: SegmentedOption<BoardFieldId | typeof NONE>[] = [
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
      <Labeled label="Columns">
        <SegmentedControl
          label="Columns"
          options={columnOptions}
          value={grouping.columns}
          onChange={(id) => {
            setGrouping(chooseColumns(grouping, id))
          }}
        />
      </Labeled>
      <Labeled label="Sections">
        <SegmentedControl
          label="Sections"
          options={sectionOptions}
          value={grouping.sections ?? NONE}
          onChange={(id) => {
            setGrouping(chooseSections(grouping, id === NONE ? null : id))
          }}
        />
      </Labeled>
    </>
  )
}

const layouts: readonly SegmentedOption<BoardLayout>[] = [
  { value: 'horizontal', label: 'Horizontal', icon: <RectangleSplit3x1 /> },
  { value: 'vertical', label: 'Vertical', icon: <RectangleSplit1x3 /> },
]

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
