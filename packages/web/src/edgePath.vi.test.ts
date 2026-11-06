import { describe, expect, it } from 'vitest'
import {
  ARROW_LENGTH,
  EDGE_DASH,
  EDGE_DASH_MIN,
  EDGE_WIDTH,
  edgeDashes,
  edgeShape,
  roundedPath,
} from '@monorepo/web/src/edgePath'
import { MAX_ZOOM, MIN_ZOOM, ZOOM_STEPS } from '@monorepo/web/src/graphZoom'

// How an edge's route is drawn: rounded corners, an arrowhead at its first
// point

describe('roundedPath', () => {
  it('draws a straight route as one line', () => {
    expect(
      roundedPath(
        [
          { x: 0, y: 0 },
          { x: 0, y: 50 },
        ],
        8
      )
    ).toBe('M0 0L0 50')
  })

  it('rounds each corner with the radius', () => {
    expect(
      roundedPath(
        [
          { x: 0, y: 0 },
          { x: 0, y: 40 },
          { x: 100, y: 40 },
          { x: 100, y: 80 },
        ],
        8
      )
    ).toBe('M0 0L0 32Q0 40 8 40L92 40Q100 40 100 48L100 80')
  })

  it('makes a corner smaller where a segment is too short for it', () => {
    expect(
      roundedPath(
        [
          { x: 0, y: 0 },
          { x: 0, y: 10 },
          { x: 6, y: 10 },
          { x: 6, y: 50 },
        ],
        8
      )
    ).toBe('M0 0L0 7Q0 10 3 10L3 10Q6 10 6 13L6 50')
  })

  it('skips repeated points', () => {
    expect(
      roundedPath(
        [
          { x: 0, y: 0 },
          { x: 0, y: 0 },
          { x: 0, y: 50 },
        ],
        8
      )
    ).toBe('M0 0L0 50')
  })
})

describe('edgeShape', () => {
  it('puts the arrowhead at the first point, pointing back along the route', () => {
    const shape = edgeShape([
      { x: 10, y: 0 },
      { x: 10, y: 50 },
    ])
    expect(shape?.line).toBe(`M10 ${String(ARROW_LENGTH)}L10 50`)
    expect(shape?.arrow).toBe('M10 0L13.5 7L6.5 7Z')
  })

  it('points the arrowhead into the node its route leaves', () => {
    // A route from a node's bottom (y 100) that turns and goes up into
    // another node above
    const shape = edgeShape([
      { x: 0, y: 100 },
      { x: 0, y: 120 },
      { x: 40, y: 120 },
      { x: 40, y: 60 },
    ])
    expect(shape?.arrow).toBe('M0 100L3.5 107L-3.5 107Z')
    // The rounded line, from the arrowhead's base (the first corner
    // smaller, the segment being short)
    expect(shape?.line).toBe(
      'M0 107L0 113.5Q0 120 6.5 120L32 120Q40 120 40 112L40 60'
    )
  })

  it('has nothing to draw for less than two points', () => {
    expect(edgeShape([{ x: 0, y: 0 }])).toBeUndefined()
    expect(edgeShape([])).toBeUndefined()
  })
})

describe('edgeDashes', () => {
  // The dashes as they are on screen, at a zoom
  function onScreen(zoom: number) {
    const [dash = 0, gap = 0] = edgeDashes(zoom).split(' ').map(Number)
    return { dash: dash * zoom, gap: gap * zoom }
  }

  it('is the pattern as it is at 100%', () => {
    expect(edgeDashes(1)).toBe(
      `${String(EDGE_DASH.dash)} ${String(EDGE_DASH.gap)}`
    )
  })

  it('scales with the drawing when zoomed in', () => {
    expect(edgeDashes(2)).toBe(edgeDashes(1))
  })

  it('never gets shorter on screen than the least', () => {
    for (const zoom of [MIN_ZOOM, ...ZOOM_STEPS, MAX_ZOOM]) {
      const { dash, gap } = onScreen(zoom)
      expect(dash, String(zoom)).toBeGreaterThanOrEqual(EDGE_DASH_MIN.dash)
      expect(gap, String(zoom)).toBeGreaterThanOrEqual(EDGE_DASH_MIN.gap)
    }
  })

  it('holds the least on screen at the furthest zoom', () => {
    expect(onScreen(MIN_ZOOM).dash).toBeCloseTo(EDGE_DASH_MIN.dash)
    expect(onScreen(MIN_ZOOM).gap).toBeCloseTo(EDGE_DASH_MIN.gap)
  })

  it('leaves gaps wider than the line, which never gets thinner than a pixel', () => {
    for (const zoom of [MIN_ZOOM, ...ZOOM_STEPS, MAX_ZOOM]) {
      const line = Math.max(EDGE_WIDTH, 1 / zoom) * zoom
      expect(onScreen(zoom).gap, String(zoom)).toBeGreaterThan(line)
    }
  })
})
