// Which item of a dropdown menu (`components/DropdownMenu.tsx`) gets the
// focus, by keyboard. Items are known by their position; a disabled item
// is never focused, so the arrows skip it. Every function gives
// `undefined` when no item can be focused.

// What a menu needs to know about an item to move between them
export type MenuNavItem = {
  label: string
  disabled: boolean
}

// A menu's entries as they're laid out: its `items`, each followed by its
// own action if it has one, and the menu's `actions` below them. Every one
// is a menu item, so these are what the keyboard moves through.
export function menuNavItems(
  items: readonly {
    label: string
    disabled?: boolean
    action?: { label: string; disabled?: boolean } | undefined
  }[],
  actions: readonly { label: string; disabled?: boolean }[]
): MenuNavItem[] {
  const entry = ({
    label,
    disabled,
  }: {
    label: string
    disabled?: boolean
  }) => ({ label, disabled: disabled === true })
  return [
    ...items.flatMap((item) => [
      entry(item),
      ...(item.action === undefined ? [] : [entry(item.action)]),
    ]),
    ...actions.map(entry),
  ]
}

// Where each of a menu's `items` is among its entries (`menuNavItems`)
export function itemPositions(
  items: readonly { label: string; action?: unknown }[]
): number[] {
  let next = 0
  return items.map((item) => {
    const position = next
    next += item.action === undefined ? 1 : 2
    return position
  })
}

// The next item that isn't disabled after `from`, going `step` (down: 1,
// up: -1), wrapping around the ends. `from` may be just outside the list
// (-1 or `items.length`), so the first or the last item is next.
export function nextEnabled(
  items: readonly MenuNavItem[],
  from: number,
  step: 1 | -1
): number | undefined {
  const count = items.length
  for (let offset = 1; offset <= count; offset++) {
    const index = (((from + step * offset) % count) + count) % count
    if (items[index]?.disabled === false) return index
  }
  return undefined
}

export function firstEnabled(
  items: readonly MenuNavItem[]
): number | undefined {
  return nextEnabled(items, -1, 1)
}

export function lastEnabled(items: readonly MenuNavItem[]): number | undefined {
  return nextEnabled(items, items.length, -1)
}

// Where the focus starts when the menu opens: on the `current` item (the
// checked one, if any and not disabled), otherwise on the first item, or
// the last when the menu was opened with the up arrow
export function initialIndex(
  items: readonly MenuNavItem[],
  current: number | undefined,
  from: 'first' | 'last'
): number | undefined {
  if (current !== undefined && items[current]?.disabled === false) {
    return current
  }
  return from === 'first' ? firstEnabled(items) : lastEnabled(items)
}

// Type to jump: the next item after `from` (wrapping) whose label starts
// with `key`, a single typed character, ignoring case
export function typeahead(
  items: readonly MenuNavItem[],
  from: number,
  key: string
): number | undefined {
  const count = items.length
  const typed = key.toLocaleLowerCase()
  for (let offset = 1; offset <= count; offset++) {
    const index = (from + offset) % count
    const item = items[index]
    if (
      item?.disabled === false &&
      item.label.toLocaleLowerCase().startsWith(typed)
    ) {
      return index
    }
  }
  return undefined
}
