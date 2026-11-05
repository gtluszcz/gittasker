import { describe, expect, it } from 'vitest'
import { CONTROL_GAP, GROUP_GAP } from '@monorepo/web/src/boardToolbarFit'
import {
  fitGraphToolbar,
  graphStepWidth,
  ROOMIEST_GRAPH_STEP,
  ROOT_MIN_WIDTH,
} from '@monorepo/web/src/graphToolbarFit'
import type { GraphToolbarWidths } from '@monorepo/web/src/graphToolbarFit'

// The Graph's controls row on one line: the combobox shrinks first, then
// the Links button keeps only its icon

const widths: GraphToolbarWidths = {
  available: 0,
  links: { full: 60, icon: 30 },
  subtitle: 30,
}

const at = (available: number) => fitGraphToolbar({ ...widths, available })

describe('fitGraphToolbar', () => {
  it('needs the combobox at its minimum, then the controls with their gaps', () => {
    expect(graphStepWidth(ROOMIEST_GRAPH_STEP, widths)).toBe(
      ROOT_MIN_WIDTH + GROUP_GAP + 60 + CONTROL_GAP + 30
    )
    expect(graphStepWidth({ links: 'icon' }, widths)).toBe(
      ROOT_MIN_WIDTH + GROUP_GAP + 30 + CONTROL_GAP + 30
    )
  })

  it('keeps the Links button whole while the combobox can shrink', () => {
    const full = graphStepWidth(ROOMIEST_GRAPH_STEP, widths)
    expect(at(1000)).toEqual({ links: 'full' })
    expect(at(full)).toEqual({ links: 'full' })
    // Fractions of a pixel are rounding
    expect(at(full - 0.4)).toEqual({ links: 'full' })
  })

  it('shows only the icon once the combobox is at its minimum', () => {
    const full = graphStepWidth(ROOMIEST_GRAPH_STEP, widths)
    expect(at(full - 1)).toEqual({ links: 'icon' })
  })

  it('keeps the icon when nothing fits', () => {
    expect(at(0)).toEqual({ links: 'icon' })
  })
})
