import { Outlet } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { SegmentedControl } from '@monorepo/web/src/components/SegmentedControl'
import type { SegmentedOption } from '@monorepo/web/src/components/SegmentedControl'
import { PaneScreenContext } from '@monorepo/web/src/paneScreen'
import type { PaneScreen, PaneScreenState } from '@monorepo/web/src/paneScreen'
import { singlePane } from '@monorepo/web/src/paneTree'
import { INITIAL_PANE } from '@monorepo/web/src/paneViews'
import { TopBarSlotContext } from '@monorepo/web/src/topBar'

type Theme = 'auto' | 'light' | 'dark'

const themes: readonly SegmentedOption<Theme>[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

// The root route's component: every page, under one slim top bar spanning
// the window (the user's request: little room lost to it). The page puts
// its part on the bar's left (`TopBarContent`); the theme picker is on the
// right. The page fills the rest of the window and scrolls inside it.
// The theme and the project page's screen of panes (their arrangement,
// each pane's view and its settings: the boards' grouping, filters,
// layout and card subtitle) are this component's state only, never stored
// anywhere (the user's decision): they last as long as the window, so
// navigating keeps them (to another project too; filters are kept per
// project) and a reload starts at Auto and one board pane again. Pages
// read the screen through a React context from here
// (`PaneScreenContext`).
export function Root() {
  const [theme, setTheme] = useState<Theme>('auto')
  const [screen, setScreen] = useState<PaneScreen>(() =>
    singlePane(INITIAL_PANE)
  )
  const paneScreen = useMemo<PaneScreenState>(
    () => ({ screen, setScreen }),
    [screen]
  )
  const [topBarSlot, setTopBarSlot] = useState<HTMLElement | null>(null)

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
    <div className="flex h-dvh flex-col">
      <header className="flex h-9 shrink-0 items-center gap-3 border-b border-separator px-3">
        <div
          ref={setTopBarSlot}
          className="flex min-w-0 flex-1 items-center gap-3"
        />
        <ThemePicker theme={theme} onChange={setTheme} />
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <TopBarSlotContext value={topBarSlot}>
          <PaneScreenContext value={paneScreen}>
            <Outlet />
          </PaneScreenContext>
        </TopBarSlotContext>
      </div>
    </div>
  )
}

// The theme's segmented control, small, at the top bar's right end
function ThemePicker({
  theme,
  onChange,
}: {
  theme: Theme
  onChange: (theme: Theme) => void
}) {
  return (
    <SegmentedControl
      label="Theme"
      options={themes}
      value={theme}
      onChange={onChange}
      size="small"
    />
  )
}
