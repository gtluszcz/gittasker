import { Outlet } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { SegmentedControl } from '@monorepo/web/src/components/SegmentedControl'
import type { SegmentedOption } from '@monorepo/web/src/components/SegmentedControl'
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
// The theme is this component's state only, never stored anywhere (the
// user's decision): it lasts as long as the window, so navigating keeps it
// and a reload starts at Auto.
export function Root() {
  const [theme, setTheme] = useState<Theme>('auto')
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
          <Outlet />
        </TopBarSlotContext>
      </div>
    </div>
  )
}

// The theme's segmented control, at the top bar's right end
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
    />
  )
}
