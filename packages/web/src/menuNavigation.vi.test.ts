import { describe, expect, it } from 'vitest'
import {
  firstEnabled,
  initialIndex,
  itemPositions,
  lastEnabled,
  menuNavItems,
  nextEnabled,
  typeahead,
} from '@monorepo/web/src/menuNavigation'
import type { MenuNavItem } from '@monorepo/web/src/menuNavigation'

const item = (label: string, disabled = false): MenuNavItem => ({
  label,
  disabled,
})

// Status | Day (disabled) | Type | None, like Sections with status columns
// would be if Day were the columns' field
const items = [item('Status'), item('Day', true), item('Type'), item('None')]

describe('a menu with actions', () => {
  const remove = { label: 'Remove B' }
  const menuItems = [
    { label: 'A' },
    { label: 'B', action: remove },
    { label: 'C', disabled: true, action: { label: 'Remove C' } },
    { label: 'D' },
  ]
  const entries = menuNavItems(menuItems, [{ label: 'Add…' }])

  it('lists an item’s action right after it, the menu’s last', () => {
    expect(entries).toEqual([
      item('A'),
      item('B'),
      item('Remove B'),
      item('C', true),
      item('Remove C'),
      item('D'),
      item('Add…'),
    ])
  })

  it('reaches the action of an item that can’t be chosen', () => {
    expect(nextEnabled(entries, 2, 1)).toBe(4)
  })

  it('knows where each item is among the entries', () => {
    expect(itemPositions(menuItems)).toEqual([0, 1, 3, 5])
  })

  it('skips a disabled action', () => {
    const locked = menuNavItems(
      [{ label: 'A', action: { label: 'Remove A', disabled: true } }],
      [{ label: 'Add…', disabled: true }]
    )
    expect(locked).toEqual([
      item('A'),
      item('Remove A', true),
      item('Add…', true),
    ])
    expect(nextEnabled(locked, 0, 1)).toBe(0)
  })

  it('leaves a menu with no actions as it is', () => {
    const plain = [{ label: 'A' }, { label: 'B', disabled: true }]
    expect(menuNavItems(plain, [])).toEqual([item('A'), item('B', true)])
    expect(itemPositions(plain)).toEqual([0, 1])
  })
})

describe('nextEnabled', () => {
  it('moves down and up, skipping disabled items', () => {
    expect(nextEnabled(items, 0, 1)).toBe(2)
    expect(nextEnabled(items, 2, -1)).toBe(0)
    expect(nextEnabled(items, 2, 1)).toBe(3)
  })

  it('wraps around the ends', () => {
    expect(nextEnabled(items, 3, 1)).toBe(0)
    expect(nextEnabled(items, 0, -1)).toBe(3)
  })

  it('starts from just outside the list', () => {
    expect(nextEnabled(items, -1, 1)).toBe(0)
    expect(nextEnabled(items, items.length, -1)).toBe(3)
  })

  it('stays on the only enabled item', () => {
    const one = [item('A', true), item('B'), item('C', true)]
    expect(nextEnabled(one, 1, 1)).toBe(1)
    expect(nextEnabled(one, 1, -1)).toBe(1)
  })

  it('gives undefined when every item is disabled, or there are none', () => {
    expect(nextEnabled([item('A', true), item('B', true)], 0, 1)).toBe(
      undefined
    )
    expect(nextEnabled([], -1, 1)).toBe(undefined)
  })
})

describe('firstEnabled and lastEnabled', () => {
  it('skip disabled items at the ends', () => {
    const ends = [item('A', true), item('B'), item('C'), item('D', true)]
    expect(firstEnabled(ends)).toBe(1)
    expect(lastEnabled(ends)).toBe(2)
  })

  it('give undefined with no item to focus', () => {
    expect(firstEnabled([])).toBe(undefined)
    expect(lastEnabled([item('A', true)])).toBe(undefined)
  })
})

describe('initialIndex', () => {
  it('starts on the current item', () => {
    expect(initialIndex(items, 2, 'first')).toBe(2)
    expect(initialIndex(items, 2, 'last')).toBe(2)
  })

  it('starts on the first or last item with no current one', () => {
    expect(initialIndex(items, undefined, 'first')).toBe(0)
    expect(initialIndex(items, undefined, 'last')).toBe(3)
  })

  it('skips a current item that is disabled', () => {
    expect(initialIndex(items, 1, 'first')).toBe(0)
    expect(initialIndex(items, 1, 'last')).toBe(3)
  })
})

describe('typeahead', () => {
  it('jumps to the next item starting with the key, ignoring case', () => {
    expect(typeahead(items, 0, 't')).toBe(2)
    expect(typeahead(items, -1, 'N')).toBe(3)
  })

  it('cycles through the items with the same first letter', () => {
    const twins = [item('Type'), item('Status'), item('Title')]
    expect(typeahead(twins, 0, 't')).toBe(2)
    expect(typeahead(twins, 2, 't')).toBe(0)
  })

  it('skips disabled items and gives undefined with no match', () => {
    expect(typeahead(items, 0, 'd')).toBe(undefined)
    expect(typeahead(items, 0, 'x')).toBe(undefined)
  })
})
