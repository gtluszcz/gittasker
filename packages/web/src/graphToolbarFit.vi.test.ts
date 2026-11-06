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
// the Blockers button keeps only its icon, then the zoom controls fold

const widths: GraphToolbarWidths = {
  available: 0,
  history: 46,
  blockers: { full: 60, icon: 30 },
  zoom: { full: 90, folded: 50 },
  subtitle: 30,
}

const at = (available: number) => fitGraphToolbar({ ...widths, available })

describe('fitGraphToolbar', () => {
  it('needs Back and Forward, the combobox at its minimum, then the controls with their gaps', () => {
    const start = 46 + GROUP_GAP + ROOT_MIN_WIDTH + GROUP_GAP
    expect(graphStepWidth(ROOMIEST_GRAPH_STEP, widths)).toBe(
      start + 60 + CONTROL_GAP + 90 + CONTROL_GAP + 30
    )
    expect(graphStepWidth({ blockers: 'icon', zoom: 'full' }, widths)).toBe(
      start + 30 + CONTROL_GAP + 90 + CONTROL_GAP + 30
    )
    expect(graphStepWidth({ blockers: 'icon', zoom: 'folded' }, widths)).toBe(
      start + 30 + CONTROL_GAP + 50 + CONTROL_GAP + 30
    )
  })

  it('keeps Back and Forward in every step', () => {
    // Wider buttons need more room for the same step
    const wider = { ...widths, history: 146 }
    const full = graphStepWidth(ROOMIEST_GRAPH_STEP, widths)
    expect(fitGraphToolbar({ ...widths, available: full })).toEqual(
      ROOMIEST_GRAPH_STEP
    )
    expect(fitGraphToolbar({ ...wider, available: full })).toEqual({
      blockers: 'icon',
      zoom: 'folded',
    })
  })

  it('keeps the Blockers button whole while the combobox can shrink', () => {
    const full = graphStepWidth(ROOMIEST_GRAPH_STEP, widths)
    expect(at(1000)).toEqual(ROOMIEST_GRAPH_STEP)
    expect(at(full)).toEqual(ROOMIEST_GRAPH_STEP)
    // Fractions of a pixel are rounding
    expect(at(full - 0.4)).toEqual(ROOMIEST_GRAPH_STEP)
  })

  it('shows only the icon once the combobox is at its minimum', () => {
    const full = graphStepWidth(ROOMIEST_GRAPH_STEP, widths)
    expect(at(full - 1)).toEqual({ blockers: 'icon', zoom: 'full' })
  })

  it('folds the zoom controls once the Blockers icon doesn’t make room', () => {
    const icon = graphStepWidth({ blockers: 'icon', zoom: 'full' }, widths)
    expect(at(icon)).toEqual({ blockers: 'icon', zoom: 'full' })
    expect(at(icon - 1)).toEqual({ blockers: 'icon', zoom: 'folded' })
  })

  it('keeps the most compact step when nothing fits', () => {
    expect(at(0)).toEqual({ blockers: 'icon', zoom: 'folded' })
  })
})
