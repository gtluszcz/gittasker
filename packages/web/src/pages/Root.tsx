import { Outlet } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { DEFAULT_GROUPING } from '@monorepo/web/src/boardFields'
import type { BoardFieldId } from '@monorepo/web/src/boardFields'
import type { BoardGrouping } from '@monorepo/web/src/boardGrouping'
import {
  BoardGroupingContext,
  BoardLayoutContext,
} from '@monorepo/web/src/boardLayout'
import type {
  BoardGroupingState,
  BoardLayout,
  BoardLayoutState,
} from '@monorepo/web/src/boardLayout'
import { SegmentedControl } from '@monorepo/web/src/components/SegmentedControl'
import type { SegmentedOption } from '@monorepo/web/src/components/SegmentedControl'

type Theme = 'auto' | 'light' | 'dark'

const themes: readonly SegmentedOption<Theme>[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

// The root route's component: every page, with the theme picker on top.
// The theme, the board layout and the board's grouping are this
// component's state only, never stored anywhere (the user's decision): they
// last as long as the window, so navigating keeps them and a reload starts
// at Auto, horizontal and status columns with day sections again. Pages
// read them through React contexts from here (`BoardLayoutContext`,
// `BoardGroupingContext`).
export function Root() {
  const [theme, setTheme] = useState<Theme>('auto')
  const [layout, setLayout] = useState<BoardLayout>('horizontal')
  const boardLayout = useMemo<BoardLayoutState>(
    () => ({ layout, setLayout }),
    [layout]
  )
  const [grouping, setGrouping] =
    useState<BoardGrouping<BoardFieldId>>(DEFAULT_GROUPING)
  const boardGrouping = useMemo<BoardGroupingState>(
    () => ({ grouping, setGrouping }),
    [grouping]
  )

  // `index.css` reads `data-theme` on `<html>`: none means Auto (the
  // system's `prefers-color-scheme` decides, live)
  useEffect(() => {
    const root = document.documentElement
    if (theme === 'auto') delete root.dataset['theme']
    else root.dataset['theme'] = theme
    return () => {
      delete root.dataset['theme']
    }
  }, [theme])

  return (
    <>
      <BoardLayoutContext value={boardLayout}>
        <BoardGroupingContext value={boardGrouping}>
          <Outlet />
        </BoardGroupingContext>
      </BoardLayoutContext>
      <ThemePicker theme={theme} onChange={setTheme} />
    </>
  )
}

// The theme's segmented control, fixed in the top right corner
function ThemePicker({
  theme,
  onChange,
}: {
  theme: Theme
  onChange: (theme: Theme) => void
}) {
  // The fill is translucent, so the outer box backs it with the page color:
  // a scrolled board doesn't show through
  return (
    <div className="fixed top-3 right-4 z-10 rounded-lg bg-grouped">
      <SegmentedControl
        label="Theme"
        options={themes}
        value={theme}
        onChange={onChange}
      />
    </div>
  )
}
