import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { CONTROL_SIZE } from '@monorepo/web/src/controls'

// The surface every dropdown panel of the app shares: the filters' panels
// (`BoardFilters`) and the menus of `DropdownMenu`
const panelClass =
  'absolute top-full z-20 mt-1.5 max-w-[calc(100vw-2rem)] rounded-xl bg-grouped-secondary p-1.5 text-[13px] shadow-lg ring-1 ring-separator dark:bg-grouped-tertiary'

// The open popovers, the latest last. A popover can open inside another's
// panel (a menu in the board's More panel): Escape dismisses only the
// latest, so it closes one level at a time.
const openPopovers: symbol[] = []

// A dropdown: its trigger (the first child) and, while `open`, a panel
// under it with the rest. Escape or a press outside both dismisses it (a
// press in a popover opened inside its panel is inside it too).
// When it closes with the focus inside it (or lost, its button gone), the
// focus goes back to the trigger: its first button, or its text box (a
// combobox's).
export function Popover({
  label,
  open,
  onDismiss,
  align = 'start',
  width = 'w-64',
  className = '',
  children,
}: {
  // The panel's accessible name, as a dialog. `undefined` for a panel
  // whose content has a role of its own (a menu).
  label: string | undefined
  open: boolean
  onDismiss: () => void
  // Which edge of the trigger the panel lines up with: `end` for a trigger
  // at the right end of a row, so the panel stays in the window
  align?: 'start' | 'end'
  // The panel's width, as a Tailwind class
  width?: string
  // More classes for the wrapper around the trigger and the panel, e.g. to
  // keep it from shrinking in a row
  className?: string
  children: [ReactNode, ReactNode]
}) {
  const wrapper = useRef<HTMLDivElement>(null)
  const [trigger, content] = children
  const dismiss = useRef(onDismiss)
  useEffect(() => {
    dismiss.current = onDismiss
  })

  useEffect(() => {
    if (!open) return
    const token = Symbol('popover')
    openPopovers.push(token)
    const onPointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        wrapper.current?.contains(event.target) !== true
      ) {
        dismiss.current()
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || openPopovers.at(-1) !== token) return
      event.preventDefault()
      dismiss.current()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    const element = wrapper.current
    return () => {
      openPopovers.splice(openPopovers.indexOf(token), 1)
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
      const focused = document.activeElement
      if (
        focused === null ||
        focused === document.body ||
        element?.contains(focused) === true
      ) {
        element?.querySelector<HTMLElement>('button, input')?.focus()
      }
    }
  }, [open])

  return (
    <div ref={wrapper} className={`relative min-w-0 ${className}`}>
      {trigger}
      {open && (
        <div
          role={label === undefined ? undefined : 'dialog'}
          aria-label={label}
          className={`${panelClass} ${width} ${align === 'start' ? 'left-0' : 'right-0'}`}
        >
          {content}
        </div>
      )}
    </div>
  )
}

// A row of a dropdown panel: a filter's field or value, a menu's item
export const popoverItemClass =
  'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-label hover:bg-fill-tertiary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-system-blue'

// A dropdown's trigger button, like the Filter button: a quiet filled
// pill of the controls' one size (`controls.ts`)
export const popoverTriggerClass = `flex ${CONTROL_SIZE} items-center gap-1 rounded-md bg-fill px-2 text-label hover:bg-fill/70 focus-visible:outline-2 focus-visible:outline-system-blue disabled:text-label-tertiary disabled:hover:bg-fill`
