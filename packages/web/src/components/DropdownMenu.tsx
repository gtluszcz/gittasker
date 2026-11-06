import { useId, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import type { GroupMark } from '@monorepo/web/src/boardGrouping'
import { Checkmark } from '@monorepo/web/src/components/icons/Checkmark'
import { Mark } from '@monorepo/web/src/components/Mark'
import {
  Popover,
  popoverItemClass,
  popoverTriggerClass,
} from '@monorepo/web/src/components/Popover'
import {
  firstEnabled,
  initialIndex,
  itemPositions,
  lastEnabled,
  menuNavItems,
  nextEnabled,
  typeahead,
} from '@monorepo/web/src/menuNavigation'

// Something a menu does rather than chooses (a `menuitem`, never checked):
// picking it closes the menu, then runs `onSelect`
export type DropdownAction = {
  // Its name, shown in the menu's actions; a tooltip on an item's action
  label: string
  icon: ReactNode
  onSelect: () => void
  // Shown dimmed, and can't be picked; the arrow keys skip it.
  // `disabledTitle` (its tooltip) says why.
  disabled?: boolean
  disabledTitle?: string
}

export type DropdownItem<T extends string> = {
  value: T
  label: string
  // The tooltip of an item that isn't disabled, e.g. for a label that can
  // be cut short
  title?: string | undefined
  // Drawn before the label with `Mark`, like the board's groups
  mark?: GroupMark | undefined
  // Shown dimmed, and can't be chosen; the arrow keys skip it.
  // `disabledTitle` (its tooltip) says why.
  disabled?: boolean
  disabledTitle?: string
  // An icon button at the row's end, for the item itself (remove it). Not
  // inside the item, which can't hold a button: a menu item of its own,
  // right after it, so the arrow keys reach it too, also on a disabled item
  action?: DropdownAction | undefined
}

// What the menu chooses: `one` value (a check mark on it; picking an item
// applies it and closes the menu), or `many` (each item toggles on or off
// and the menu stays open, so several can be toggled in one go; `values`
// come back in the items' order)
export type DropdownSelection<T extends string> =
  | { mode: 'one'; value: T; onChange: (value: T) => void }
  | {
      mode: 'many'
      values: readonly T[]
      onChange: (values: readonly T[]) => void
    }

const NO_ACTIONS: readonly DropdownAction[] = []

// A button that opens a menu of `items` (the ARIA menu button pattern) in
// a `Popover`, the panel the filters use. Enter, Space or an arrow key on
// the button opens it, with the focus on the checked item (or the first
// one; the last with the up arrow). In the menu: the arrows (wrapping),
// Home and End move between the items, skipping disabled ones, a letter
// jumps to the next item starting with it, Enter or Space picks, Escape
// closes with the focus back on the button, and Tab closes it and moves
// on. A press outside closes it too. Nothing is applied but what's picked.
// A menu can have `actions`, under its items after a separator, and an item
// its own (`DropdownItem`); the keyboard goes through them all in order.
export function DropdownMenu<T extends string>({
  label,
  trigger,
  triggerLabel,
  triggerClass = '',
  items,
  actions = NO_ACTIONS,
  selection,
  align,
}: {
  // The menu's accessible name
  label: string
  // The button's content
  trigger: ReactNode
  // The button's accessible name and tooltip, for a button whose content
  // doesn't say it (an icon); `undefined` when the content names it
  triggerLabel: string | undefined
  // More classes for the button, e.g. so a long label can be cut short
  triggerClass?: string
  items: readonly DropdownItem<T>[]
  actions?: readonly DropdownAction[]
  selection: DropdownSelection<T>
  align: 'start' | 'end'
}) {
  const menuId = useId()
  const menu = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  // Where the focus starts when the menu opens (`initialIndex`)
  const [start, setStart] = useState<'first' | 'last'>('first')

  // Every menu item in the menu's order; `positions` has each of `items`'
  // place among them
  const navItems = menuNavItems(items, actions)
  const positions = itemPositions(items)
  const isChecked = (value: T) =>
    selection.mode === 'one'
      ? selection.value === value
      : selection.values.includes(value)
  // The checked item of a `one` menu, where the focus starts
  const currentIndex =
    selection.mode === 'one'
      ? items.findIndex((item) => item.value === selection.value)
      : -1
  const current = positions[currentIndex]
  const firstFocus = initialIndex(navItems, current, start)

  const menuItems = () =>
    Array.from(
      menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []
    )
  const focusItem = (index: number | undefined) => {
    if (index !== undefined) menuItems()[index]?.focus()
  }
  const close = () => {
    setOpen(false)
  }

  const choose = (item: DropdownItem<T>) => {
    if (item.disabled === true) return
    if (selection.mode === 'one') {
      if (item.value !== selection.value) selection.onChange(item.value)
      close()
      return
    }
    const on = !isChecked(item.value)
    selection.onChange(
      items
        .filter((other) =>
          other.value === item.value ? on : isChecked(other.value)
        )
        .map((other) => other.value)
    )
  }

  const run = (action: DropdownAction) => {
    if (action.disabled === true) return
    close()
    action.onSelect()
  }

  const onTriggerKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const from = event.key === 'ArrowDown' ? 'first' : 'last'
    if (open) {
      focusItem(initialIndex(navItems, current, from))
    } else {
      setStart(from)
      setOpen(true)
    }
  }

  const onMenuKeyDown = (event: KeyboardEvent) => {
    const focused = menuItems().findIndex(
      (element) => element === document.activeElement
    )
    let next: number | undefined
    switch (event.key) {
      case 'ArrowDown':
        next = nextEnabled(navItems, focused, 1)
        break
      case 'ArrowUp':
        next = nextEnabled(
          navItems,
          focused === -1 ? navItems.length : focused,
          -1
        )
        break
      case 'Home':
        next = firstEnabled(navItems)
        break
      case 'End':
        next = lastEnabled(navItems)
        break
      case 'Tab':
        // The focus moves on as usual, and the menu closes behind it
        close()
        return
      default:
        if (
          event.key.length !== 1 ||
          event.key === ' ' ||
          event.ctrlKey ||
          event.metaKey ||
          event.altKey
        ) {
          return
        }
        next = typeahead(navItems, focused, event.key)
    }
    event.preventDefault()
    focusItem(next)
  }

  return (
    <Popover
      label={undefined}
      open={open}
      onDismiss={close}
      align={align}
      width="w-max min-w-40"
    >
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={triggerLabel}
        title={triggerLabel}
        onClick={() => {
          if (open) {
            close()
          } else {
            setStart('first')
            setOpen(true)
          }
        }}
        onKeyDown={onTriggerKeyDown}
        className={`${popoverTriggerClass} ${triggerClass}`}
      >
        {trigger}
      </button>
      {open && (
        <div
          ref={menu}
          id={menuId}
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKeyDown}
          className="max-w-72"
        >
          {items.map((item, index) => {
            const checked = isChecked(item.value)
            const disabled = item.disabled === true
            const position = positions[index]
            const { action } = item
            return (
              <div key={item.value} role="none" className="flex items-center">
                <button
                  type="button"
                  role={
                    selection.mode === 'one'
                      ? 'menuitemradio'
                      : 'menuitemcheckbox'
                  }
                  aria-checked={checked}
                  aria-disabled={disabled || undefined}
                  title={disabled ? item.disabledTitle : item.title}
                  tabIndex={-1}
                  // A menu takes the focus when it opens (React focuses this
                  // item as it mounts)
                  autoFocus={position === firstFocus}
                  onClick={() => {
                    choose(item)
                  }}
                  className={`${popoverItemClass} min-w-0 aria-disabled:cursor-default aria-disabled:text-label-tertiary aria-disabled:hover:bg-transparent`}
                >
                  <span className="flex size-3.5 shrink-0 items-center text-system-blue">
                    {checked && <Checkmark />}
                  </span>
                  <Mark mark={item.mark} small />
                  <span className="truncate">{item.label}</span>
                </button>
                {action !== undefined && (
                  <button
                    type="button"
                    role="menuitem"
                    aria-label={action.label}
                    aria-disabled={action.disabled === true || undefined}
                    title={
                      action.disabled === true
                        ? action.disabledTitle
                        : action.label
                    }
                    tabIndex={-1}
                    autoFocus={
                      position !== undefined && position + 1 === firstFocus
                    }
                    onClick={() => {
                      run(action)
                    }}
                    className="ml-0.5 shrink-0 rounded-lg p-1.5 text-label-secondary hover:bg-fill-tertiary hover:text-label focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-system-blue aria-disabled:cursor-default aria-disabled:text-label-tertiary aria-disabled:hover:bg-transparent"
                  >
                    {action.icon}
                  </button>
                )}
              </div>
            )
          })}
          {actions.length > 0 && (
            <div role="separator" className="mx-2.5 my-1 h-px bg-separator" />
          )}
          {actions.map((action, index) => (
            <button
              key={action.label}
              type="button"
              role="menuitem"
              aria-disabled={action.disabled === true || undefined}
              title={
                action.disabled === true ? action.disabledTitle : undefined
              }
              tabIndex={-1}
              autoFocus={
                navItems.length - actions.length + index === firstFocus
              }
              onClick={() => {
                run(action)
              }}
              className={`${popoverItemClass} aria-disabled:cursor-default aria-disabled:text-label-tertiary aria-disabled:hover:bg-transparent`}
            >
              <span className="flex size-3.5 shrink-0 items-center">
                {action.icon}
              </span>
              <span className="truncate">{action.label}</span>
            </button>
          ))}
        </div>
      )}
    </Popover>
  )
}
