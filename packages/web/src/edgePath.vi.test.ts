import { describe, expect, it } from 'vitest'
import {
  ARROW_LENGTH,
  edgeShape,
  roundedPath,
} from '@monorepo/web/src/edgePath'

// How an edge's route is drawn: rounded corners, an arrowhead at the end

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
    const shape = edgeShape([
      { x: 10, y: 0 },
      { x: 10, y: 50 },
    ])
    expect(shape?.line).toBe(`M10 0L10 ${String(50 - ARROW_LENGTH)}`)
    expect(shape?.arrow).toBe('M10 50L6.5 43L13.5 43Z')
  })

  it('points the arrowhead up into a node above', () => {
    const shape = edgeShape([
      { x: 0, y: 100 },
      { x: 0, y: 120 },
      { x: 40, y: 120 },
      { x: 40, y: 100 },
    ])
    expect(shape?.arrow).toBe('M40 100L43.5 107L36.5 107Z')
  })

  it('has nothing to draw for less than two points', () => {
    expect(edgeShape([{ x: 0, y: 0 }])).toBeUndefined()
    expect(edgeShape([])).toBeUndefined()
  })
})
