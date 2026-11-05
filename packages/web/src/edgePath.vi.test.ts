import { describe, expect, it } from 'vitest'
import {
  ARROW_LENGTH,
  CORNER_RADIUS,
  edgeShape,
  roundedPath,
} from '@monorepo/web/src/edgePath'

// How an edge's route is drawn: rounded corners, an arrowhead at either
// end or none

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
  it('ends the line at the arrowhead, whose tip is the last point', () => {
    const shape = edgeShape(
      [
        { x: 10, y: 0 },
        { x: 10, y: 50 },
      ],
      'end'
    )
    expect(shape?.line).toBe(`M10 0L10 ${String(50 - ARROW_LENGTH)}`)
    expect(shape?.arrow).toBe('M10 50L6.5 43L13.5 43Z')
  })

  it('points the arrowhead up into a node above', () => {
    const shape = edgeShape(
      [
        { x: 0, y: 100 },
        { x: 0, y: 120 },
        { x: 40, y: 120 },
        { x: 40, y: 100 },
      ],
      'end'
    )
    expect(shape?.arrow).toBe('M40 100L43.5 107L36.5 107Z')
  })

  it('puts the arrowhead at the first point with `start`, pointing back along the route', () => {
    const shape = edgeShape(
      [
        { x: 10, y: 0 },
        { x: 10, y: 50 },
      ],
      'start'
    )
    expect(shape?.line).toBe(`M10 50L10 ${String(ARROW_LENGTH)}`)
    expect(shape?.arrow).toBe('M10 0L13.5 7L6.5 7Z')
  })

  it('points a `start` arrowhead down into the node its route leaves', () => {
    // A route from a node's bottom (y 100) that turns and goes up into
    // another node above
    const shape = edgeShape(
      [
        { x: 0, y: 100 },
        { x: 0, y: 120 },
        { x: 40, y: 120 },
        { x: 40, y: 60 },
      ],
      'start'
    )
    expect(shape?.arrow).toBe('M0 100L3.5 107L-3.5 107Z')
    // The same rounded line, drawn from the other end, up to the
    // arrowhead's base (the last corner smaller, the segment being short)
    expect(shape?.line).toBe(
      'M40 60L40 112Q40 120 32 120L6.5 120Q0 120 0 113.5L0 107'
    )
  })

  it('draws the whole route and no arrowhead with `none`', () => {
    const route = [
      { x: 0, y: 0 },
      { x: 0, y: 40 },
      { x: 100, y: 40 },
      { x: 100, y: 80 },
    ]
    const shape = edgeShape(route, 'none')
    expect(shape?.line).toBe(roundedPath(route, CORNER_RADIUS))
    expect(shape?.arrow).toBeUndefined()
  })

  it('has nothing to draw for less than two points', () => {
    for (const arrowAt of ['start', 'end', 'none'] as const) {
      expect(edgeShape([{ x: 0, y: 0 }], arrowAt)).toBeUndefined()
      expect(edgeShape([], arrowAt)).toBeUndefined()
    }
  })
})
