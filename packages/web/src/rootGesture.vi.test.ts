import { describe, expect, it } from 'vitest'
import { gestureRoot, isRootGesture } from '@monorepo/web/src/rootGesture'

// The Graph's Shift+click on a card: which clicks make it the root

const keys = {
  shiftKey: false,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
}

describe('isRootGesture', () => {
  it('is Shift alone', () => {
    expect(isRootGesture({ ...keys, shiftKey: true })).toBe(true)
  })

  it('isn’t a plain click', () => {
    expect(isRootGesture(keys)).toBe(false)
  })

  it('isn’t Shift with another modifier', () => {
    for (const other of ['altKey', 'ctrlKey', 'metaKey'] as const) {
      expect(isRootGesture({ ...keys, shiftKey: true, [other]: true })).toBe(
        false
      )
    }
  })

  it('isn’t another modifier alone', () => {
    for (const other of ['altKey', 'ctrlKey', 'metaKey'] as const) {
      expect(isRootGesture({ ...keys, [other]: true })).toBe(false)
    }
  })
})

describe('gestureRoot', () => {
  it('picks the card’s task', () => {
    expect(gestureRoot('b', 'a')).toBe('b')
  })

  it('picks it with no root too', () => {
    expect(gestureRoot('b', undefined)).toBe('b')
  })

  it('changes nothing on the root’s own card', () => {
    expect(gestureRoot('a', 'a')).toBeUndefined()
  })
})
