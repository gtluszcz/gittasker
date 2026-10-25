import type { BoardLayout } from '@monorepo/web/src/boardLayout'
import { useBoardLayout } from '@monorepo/web/src/boardLayout'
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
  { value: 'horizontal', label: 'Horizontal', icon: <ColumnsIcon /> },
  { value: 'vertical', label: 'Vertical', icon: <RowsIcon /> },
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

// Three columns side by side
function ColumnsIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4">
      <g fill="none" stroke="currentColor" strokeWidth="1.4">
        <rect x="1.5" y="2.5" width="3.4" height="11" rx="1" />
        <rect x="6.3" y="2.5" width="3.4" height="11" rx="1" />
        <rect x="11.1" y="2.5" width="3.4" height="11" rx="1" />
      </g>
    </svg>
  )
}

// Three rows, one under the other
function RowsIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4">
      <g fill="none" stroke="currentColor" strokeWidth="1.4">
        <rect x="1.5" y="1.5" width="13" height="3.4" rx="1" />
        <rect x="1.5" y="6.3" width="13" height="3.4" rx="1" />
        <rect x="1.5" y="11.1" width="13" height="3.4" rx="1" />
      </g>
    </svg>
  )
}
