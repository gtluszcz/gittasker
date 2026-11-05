import { describe, expect, it } from 'vitest'
import {
  CHIP_MIN_WIDTH,
  CONTROL_GAP,
  fitToolbar,
  GROUP_GAP,
  RIGHT_CONTROLS,
  sameStep,
  splitRightControls,
  stepWidth,
  TOOLBAR_STEPS,
} from '@monorepo/web/src/boardToolbarFit'
import type {
  ToolbarStep,
  ToolbarWidths,
} from '@monorepo/web/src/boardToolbarFit'

// The board's controls row on one line: which step a width allows

const noFilters: ToolbarWidths = {
  available: 0,
  filter: 60,
  filterCollapsed: 60,
  chips: [],
  reset: 40,
  columns: { full: 120, compact: 80 },
  sections: { full: 100, compact: 60 },
  layout: 50,
  subtitle: 30,
  more: 24,
}

const twoFilters: ToolbarWidths = {
  ...noFilters,
  filterCollapsed: 80,
  chips: [150, 200],
}

const step = (index: number): ToolbarStep => {
  const found = TOOLBAR_STEPS[index]
  if (found === undefined) throw new Error(`No step ${String(index)}`)
  return found
}

// The step chosen at each width from `from` to `to`, as step indexes
function stepsOver(widths: ToolbarWidths, from: number, to: number): number[] {
  const indexes: number[] = []
  for (let available = from; available <= to; available++) {
    indexes.push(TOOLBAR_STEPS.indexOf(fitToolbar({ ...widths, available })))
  }
  return indexes
}

describe('TOOLBAR_STEPS', () => {
  it('goes from the roomiest step to every control in More', () => {
    expect(TOOLBAR_STEPS).toEqual([
      { selectors: 'full', chips: 'whole', overflow: 0 },
      { selectors: 'compact', chips: 'cut', overflow: 0 },
      { selectors: 'compact', chips: 'collapsed', overflow: 0 },
      { selectors: 'compact', chips: 'collapsed', overflow: 1 },
      { selectors: 'compact', chips: 'collapsed', overflow: 2 },
      { selectors: 'compact', chips: 'collapsed', overflow: 3 },
      { selectors: 'compact', chips: 'collapsed', overflow: 4 },
    ])
  })

  it('never needs more room than the step before', () => {
    for (const widths of [noFilters, twoFilters]) {
      for (let index = 1; index < TOOLBAR_STEPS.length; index++) {
        expect(stepWidth(step(index), widths)).toBeLessThanOrEqual(
          stepWidth(step(index - 1), widths)
        )
      }
    }
  })
})

describe('splitRightControls', () => {
  it('moves controls into More from the end, keeping their order', () => {
    expect(splitRightControls(0)).toEqual({
      shown: RIGHT_CONTROLS,
      more: [],
    })
    expect(splitRightControls(1)).toEqual({
      shown: ['columns', 'sections', 'layout'],
      more: ['subtitle'],
    })
    expect(splitRightControls(3)).toEqual({
      shown: ['columns'],
      more: ['sections', 'layout', 'subtitle'],
    })
    expect(splitRightControls(4)).toEqual({ shown: [], more: RIGHT_CONTROLS })
  })
})

describe('stepWidth', () => {
  it('adds the controls, a gap between each two and the groups’ gap', () => {
    // Filter | Columns: Status, Sections: Day, layout, eye
    expect(stepWidth(step(0), noFilters)).toBe(
      60 + GROUP_GAP + 120 + 100 + 50 + 30 + 3 * CONTROL_GAP
    )
    // Filter, two chips, Reset | the same
    expect(stepWidth(step(0), twoFilters)).toBe(
      60 + 150 + 200 + 40 + 3 * CONTROL_GAP + GROUP_GAP + 300 + 3 * CONTROL_GAP
    )
  })

  it('counts the compact selectors and the chips cut short', () => {
    expect(stepWidth(step(1), twoFilters)).toBe(
      60 +
        2 * CHIP_MIN_WIDTH +
        40 +
        3 * CONTROL_GAP +
        GROUP_GAP +
        80 +
        60 +
        50 +
        30 +
        3 * CONTROL_GAP
    )
  })

  it('never widens a chip narrower than the cut', () => {
    const narrowChip = { ...twoFilters, chips: [50] }
    expect(stepWidth(step(1), narrowChip)).toBe(
      60 +
        50 +
        40 +
        2 * CONTROL_GAP +
        GROUP_GAP +
        80 +
        60 +
        50 +
        30 +
        3 * CONTROL_GAP
    )
  })

  it('counts the Filter button with its count once the chips collapse', () => {
    expect(stepWidth(step(2), twoFilters)).toBe(
      80 + GROUP_GAP + 80 + 60 + 50 + 30 + 3 * CONTROL_GAP
    )
  })

  it('counts the More button in place of the controls it holds', () => {
    // The eye in More
    expect(stepWidth(step(3), noFilters)).toBe(
      60 + GROUP_GAP + 80 + 60 + 50 + 24 + 3 * CONTROL_GAP
    )
    // All of them
    expect(stepWidth(step(6), noFilters)).toBe(60 + GROUP_GAP + 24)
  })
})

describe('fitToolbar', () => {
  it('takes the roomiest step that fits', () => {
    const full = stepWidth(step(0), noFilters)
    expect(fitToolbar({ ...noFilters, available: 2000 })).toBe(step(0))
    expect(fitToolbar({ ...noFilters, available: full })).toBe(step(0))
    expect(fitToolbar({ ...noFilters, available: full - 1 })).toBe(step(1))
  })

  it('allows half a pixel of rounding', () => {
    const full = stepWidth(step(0), noFilters)
    expect(fitToolbar({ ...noFilters, available: full - 0.4 })).toBe(step(0))
  })

  it('keeps chips whole while the selectors have their names', () => {
    const whole = stepWidth(step(0), twoFilters)
    const cut = stepWidth(step(1), twoFilters)
    expect(fitToolbar({ ...twoFilters, available: whole - 1 })).toBe(step(1))
    expect(fitToolbar({ ...twoFilters, available: cut })).toBe(step(1))
    expect(fitToolbar({ ...twoFilters, available: cut - 1 })).toBe(step(2))
  })

  it('skips collapsing when there are no chips', () => {
    // With no filters, steps 1 and 2 need the same room, so 1 is taken
    const indexes = stepsOver(noFilters, 0, 600)
    expect(indexes).not.toContain(2)
  })

  it('moves the controls into More one by one as the row narrows', () => {
    const indexes = stepsOver(twoFilters, 0, 1000)
    // Wider rows never take a more compact step
    for (let i = 1; i < indexes.length; i++) {
      expect(indexes[i]).toBeLessThanOrEqual(indexes[i - 1] ?? 0)
    }
    expect(new Set(indexes)).toEqual(new Set([0, 1, 2, 3, 4, 5, 6]))
  })

  it('skips a step that saves no room', () => {
    // The eye alone in More is no narrower than the eye in the row
    const sameAsMore = { ...noFilters, more: noFilters.subtitle }
    expect(stepsOver(sameAsMore, 0, 600)).not.toContain(3)
  })

  it('takes the last step when nothing fits', () => {
    expect(fitToolbar({ ...twoFilters, available: 10 })).toBe(step(6))
  })
})

describe('sameStep', () => {
  it('compares steps by their parts', () => {
    expect(sameStep(step(2), { ...step(2) })).toBe(true)
    expect(sameStep(step(2), step(3))).toBe(false)
    expect(sameStep(step(0), step(1))).toBe(false)
  })
})
