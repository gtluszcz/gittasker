import { Outlet } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { SegmentedControl } from '@monorepo/web/src/components/SegmentedControl'
import type { SegmentedOption } from '@monorepo/web/src/components/SegmentedControl'
import { PaneScreenContext } from '@monorepo/web/src/paneScreen'
import type { PaneScreen, PaneScreenState } from '@monorepo/web/src/paneScreen'
import { singlePane } from '@monorepo/web/src/paneTree'
import { INITIAL_PANE } from '@monorepo/web/src/paneViews'

type Theme = 'auto' | 'light' | 'dark'

const themes: readonly SegmentedOption<Theme>[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

// The root route's component: every page, with the theme picker on top.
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
      <PaneScreenContext value={paneScreen}>
        <Outlet />
      </PaneScreenContext>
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
