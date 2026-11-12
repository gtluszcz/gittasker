import { Outlet } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { SegmentedControl } from '@monorepo/web/src/components/SegmentedControl'
import type { SegmentedOption } from '@monorepo/web/src/components/SegmentedControl'
import { TopBarSlotsContext } from '@monorepo/web/src/topBar'

type Theme = 'auto' | 'light' | 'dark'

const themes: readonly SegmentedOption<Theme>[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

// The root route's component: every page, under one slim top bar spanning
// the window (the user's request: little room lost to it). The page puts
// its parts on the bar's left and next to the theme picker
// (`TopBarContent`); the picker is at the right end. The page fills the
// rest of the window and scrolls inside it.
// The theme is this component's state only, never stored anywhere (the
// user's decision): it lasts as long as the window, so navigating keeps it
// and a reload starts at Auto.
export function Root() {
  const [theme, setTheme] = useState<Theme>('auto')
  const [start, setStart] = useState<HTMLElement | null>(null)
  const [end, setEnd] = useState<HTMLElement | null>(null)
  const topBarSlots = useMemo(() => ({ start, end }), [start, end])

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
        {/* In a narrow window the end slot gives way first: the start's
            minimum keeps the project page's way back and connection clear.
            The end's own minimum holds the project page's Fetch button and
            a short profile switcher. */}
        <div
          ref={setStart}
          className="flex min-w-[min(13rem,calc(100vw-17rem))] flex-1 items-center gap-3"
        />
        <div
          ref={setEnd}
          className="flex min-w-20 items-center gap-2 empty:hidden"
        />
        <ThemePicker theme={theme} onChange={setTheme} />
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <TopBarSlotsContext value={topBarSlots}>
          <Outlet />
        </TopBarSlotsContext>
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
