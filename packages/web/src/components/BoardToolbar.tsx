import type { BoardLayout } from '@monorepo/web/src/boardLayout'
import { useBoardLayout } from '@monorepo/web/src/boardLayout'
import { RectangleSplit1x3 } from '@monorepo/web/src/components/icons/RectangleSplit1x3'
import { RectangleSplit3x1 } from '@monorepo/web/src/components/icons/RectangleSplit3x1'
import { SegmentedControl } from '@monorepo/web/src/components/SegmentedControl'
import type { SegmentedOption } from '@monorepo/web/src/components/SegmentedControl'

// The row above the board, on the project page: the controls that change
// what the board shows, on the right. Add new board controls here.
export function BoardToolbar() {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
      <LayoutSwitcher />
    </div>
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
