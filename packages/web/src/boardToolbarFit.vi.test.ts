import { describe, expect, it } from 'vitest'
import {
  CHIP_MIN_WIDTH,
  CONTROL_GAP,
  fitToolbar,
  GROUP_GAP,
  ROOMIEST_STEP,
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
  // Not shown: the filters are the board's start
  reset: undefined,
  columns: { full: 140, compact: 80 },
  sections: { full: 120, compact: 60 },
  layout: 50,
  subtitle: 30,
  more: 24,
}

const twoFilters: ToolbarWidths = {
  ...noFilters,
  filterCollapsed: 80,
  chips: [150, 200],
  reset: 40,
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

// The right end's controls in the row, compact, with their gaps
const compactRight = 80 + 60 + 50 + 30 + 3 * CONTROL_GAP

describe('TOOLBAR_STEPS', () => {
  it('goes from the roomiest step to every right-end control in More', () => {
    expect(TOOLBAR_STEPS).toEqual([
      { selectors: 'full', chips: 'whole', more: false },
      { selectors: 'compact', chips: 'cut', more: false },
      { selectors: 'compact', chips: 'collapsed', more: false },
      { selectors: 'compact', chips: 'collapsed', more: true },
    ])
    expect(TOOLBAR_STEPS[0]).toBe(ROOMIEST_STEP)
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

describe('stepWidth', () => {
  it('adds the controls, a gap between each two and the groups’ gap', () => {
    // Filter | ▥ Columns: Status, ▤ Sections: Day, layout, eye
    expect(stepWidth(step(0), noFilters)).toBe(
      60 + GROUP_GAP + 140 + 120 + 50 + 30 + 3 * CONTROL_GAP
    )
    // Filter, two chips, Reset | the same
    expect(stepWidth(step(0), twoFilters)).toBe(
      60 + 150 + 200 + 40 + 3 * CONTROL_GAP + GROUP_GAP + 340 + 3 * CONTROL_GAP
    )
  })

  it('counts the compact selectors and the chips cut short', () => {
    expect(stepWidth(step(1), twoFilters)).toBe(
      60 + 2 * CHIP_MIN_WIDTH + 40 + 3 * CONTROL_GAP + GROUP_GAP + compactRight
    )
  })

  it('never widens a chip narrower than the cut', () => {
    const narrowChip = { ...twoFilters, chips: [50] }
    expect(stepWidth(step(1), narrowChip)).toBe(
      60 + 50 + 40 + 2 * CONTROL_GAP + GROUP_GAP + compactRight
    )
  })

  it('counts Reset only while it’s shown', () => {
    // The start's one chip, with no Reset after it
    const start: ToolbarWidths = { ...noFilters, chips: [100] }
    expect(stepWidth(step(0), start)).toBe(
      60 + CONTROL_GAP + 100 + GROUP_GAP + 140 + 120 + 50 + 30 + 3 * CONTROL_GAP
    )
    // No filters, which isn't the start: Reset alone after the button
    expect(stepWidth(step(0), { ...noFilters, reset: 40 })).toBe(
      60 + CONTROL_GAP + 40 + GROUP_GAP + 140 + 120 + 50 + 30 + 3 * CONTROL_GAP
    )
  })

  it('counts the Filter button with its count once the chips collapse', () => {
    expect(stepWidth(step(2), twoFilters)).toBe(80 + GROUP_GAP + compactRight)
  })

  it('counts only the More button once the right end goes into it', () => {
    expect(stepWidth(step(3), noFilters)).toBe(60 + GROUP_GAP + 24)
    expect(stepWidth(step(3), twoFilters)).toBe(80 + GROUP_GAP + 24)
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

  it('moves the right end into More all at once, never split', () => {
    const collapsed = stepWidth(step(2), twoFilters)
    expect(fitToolbar({ ...twoFilters, available: collapsed })).toBe(step(2))
    expect(fitToolbar({ ...twoFilters, available: collapsed - 1 })).toBe(
      step(3)
    )
  })

  it('skips collapsing when there are no chips', () => {
    // With no filters, steps 1 and 2 need the same room, so 1 is taken
    expect(stepsOver(noFilters, 0, 600)).not.toContain(2)
  })

  it('goes through every step as the row narrows, never back', () => {
    const indexes = stepsOver(twoFilters, 0, 1000)
    for (let i = 1; i < indexes.length; i++) {
      expect(indexes[i]).toBeLessThanOrEqual(indexes[i - 1] ?? 0)
    }
    expect(new Set(indexes)).toEqual(new Set([0, 1, 2, 3]))
  })

  it('takes the last step when nothing fits', () => {
    expect(fitToolbar({ ...twoFilters, available: 10 })).toBe(step(3))
  })
})
