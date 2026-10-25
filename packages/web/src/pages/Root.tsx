import { Outlet } from '@tanstack/react-router'
import { useEffect, useId, useState } from 'react'

type Theme = 'auto' | 'light' | 'dark'

const themes: readonly { value: Theme; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

// The root route's component: every page, with the theme picker on top.
// The theme is this component's state only, never stored anywhere (the
// user's decision): it lasts as long as the window, so navigating keeps it
// and a reload starts at Auto again. If a page needs it, pass it down
// through a React context from here.
export function Root() {
  const [theme, setTheme] = useState<Theme>('auto')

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
      <Outlet />
      <ThemePicker theme={theme} onChange={setTheme} />
    </>
  )
}

// An Apple-style segmented control, fixed in the top right corner. Native
// radio buttons (visually hidden) give it the keyboard behavior: Tab to the
// group, arrow keys to change.
function ThemePicker({
  theme,
  onChange,
}: {
  theme: Theme
  onChange: (theme: Theme) => void
}) {
  const name = useId()
  // The fill is translucent, so the outer box backs it with the page color:
  // a scrolled board doesn't show through
  return (
    <div className="fixed top-3 right-4 z-10 rounded-lg bg-grouped">
      <div
        role="radiogroup"
        aria-label="Theme"
        className="flex rounded-lg bg-fill p-0.5 text-[13px]"
      >
        {themes.map(({ value, label }) => (
          <label
            key={value}
            className="relative cursor-default rounded-[7px] px-3 py-0.5 text-label select-none has-checked:bg-grouped-secondary has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-system-blue dark:has-checked:bg-system-gray/60"
          >
            <input
              type="radio"
              name={name}
              value={value}
              checked={theme === value}
              onChange={() => {
                onChange(value)
              }}
              className="sr-only"
            />
            {label}
          </label>
        ))}
      </div>
    </div>
  )
}
