import { describe, expect, it } from 'vitest'
import {
  canZoom,
  clampZoom,
  fitView,
  formatZoom,
  MAX_ZOOM,
  MIN_ZOOM,
  startPan,
  startView,
  wheelZoomFactor,
  zoomAround,
  zoomStep,
  ZOOM_STEPS,
  KEEP_IN_VIEW,
  scrollRoom,
} from '@monorepo/web/src/graphZoom'

// How much of the drawing (`drawn` long, with `room` before and after
// it) is in a view of `view` scrolled to `scroll`
function inView(drawn: number, room: number, view: number, scroll: number) {
  const start = Math.max(room, scroll)
  const end = Math.min(room + drawn, scroll + view)
  return Math.max(0, end - start)
}

describe('scrollRoom', () => {
  it('keeps a quarter of the pane covered at the far ends of a large drawing', () => {
    expect(KEEP_IN_VIEW).toBe(0.25)
    const room = scrollRoom(3000, 800)
    expect(room).toBe(600)
    const range = 3000 + 2 * room - 800
    expect(inView(3000, room, 800, 0)).toBe(200)
    expect(inView(3000, room, 800, range)).toBe(200)
  })

  it('keeps a small drawing whole in view, against any edge', () => {
    // 3 cards at 10%: much smaller than the pane
    const room = scrollRoom(60, 1000)
    expect(room).toBe(940)
    const range = 60 + 2 * room - 1000
    // Scrolled all the way either way: against the pane's edge, all of it
    // in view
    expect(inView(60, room, 1000, 0)).toBe(60)
    expect(inView(60, room, 1000, range)).toBe(60)
    // And anywhere between, e.g. in the middle of the pane
    expect(range).toBeGreaterThan(0)
  })

  it('lets every drawing move the whole width of the pane', () => {
    for (const drawn of [0, 10, 200, 250, 800, 5000]) {
      const room = scrollRoom(drawn, 1000)
      const range = drawn + 2 * room - 1000
      // At least the pane's width minus what stays in view
      expect(range).toBeGreaterThanOrEqual(1000 - Math.min(drawn, 250))
      // Never a negative room or range
      expect(room).toBeGreaterThanOrEqual(0)
      expect(range).toBeGreaterThanOrEqual(0)
    }
  })

  it('has no room in a pane with no size yet', () => {
    expect(scrollRoom(500, 0)).toBe(0)
  })
})

describe('clampZoom', () => {
  it('keeps the zoom between 10% and 200%', () => {
    expect(MIN_ZOOM).toBe(0.1)
    expect(MAX_ZOOM).toBe(2)
    expect(clampZoom(0.01)).toBe(0.1)
    expect(clampZoom(5)).toBe(2)
    expect(clampZoom(0.8)).toBe(0.8)
  })
})

describe('zoomStep', () => {
  it('goes to the next stop each way', () => {
    expect(zoomStep(1, 'in')).toBe(1.1)
    expect(zoomStep(1, 'out')).toBe(0.9)
    expect(zoomStep(0.5, 'out')).toBe(0.33)
  })

  it('goes from between stops to the nearest stop that way', () => {
    expect(zoomStep(0.54, 'in')).toBe(0.67)
    expect(zoomStep(0.54, 'out')).toBe(0.5)
  })

  it('treats a zoom a hair off a stop as the stop', () => {
    expect(zoomStep(1.0004, 'in')).toBe(1.1)
    expect(zoomStep(0.9996, 'out')).toBe(0.9)
  })

  it('stays put at the ends of the range', () => {
    expect(zoomStep(MAX_ZOOM, 'in')).toBe(MAX_ZOOM)
    expect(zoomStep(MIN_ZOOM, 'out')).toBe(MIN_ZOOM)
  })

  it('has stops from the smallest zoom to the largest, in order', () => {
    expect(ZOOM_STEPS[0]).toBe(MIN_ZOOM)
    expect(ZOOM_STEPS.at(-1)).toBe(MAX_ZOOM)
    expect(ZOOM_STEPS).toContain(1)
    expect([...ZOOM_STEPS].sort((a, b) => a - b)).toEqual(ZOOM_STEPS)
  })
})

describe('canZoom', () => {
  it('is false only at the end of the range that way', () => {
    expect(canZoom(1, 'in')).toBe(true)
    expect(canZoom(1, 'out')).toBe(true)
    expect(canZoom(MAX_ZOOM, 'in')).toBe(false)
    expect(canZoom(MAX_ZOOM, 'out')).toBe(true)
    expect(canZoom(MIN_ZOOM, 'out')).toBe(false)
    expect(canZoom(MIN_ZOOM, 'in')).toBe(true)
  })
})

describe('formatZoom', () => {
  it('shows a whole percentage', () => {
    expect(formatZoom(1)).toBe('100%')
    expect(formatZoom(0.537)).toBe('54%')
    expect(formatZoom(0.1)).toBe('10%')
    expect(formatZoom(2)).toBe('200%')
  })
})

describe('wheelZoomFactor', () => {
  it('zooms in when scrolling up and out when scrolling down', () => {
    expect(wheelZoomFactor(-4, 0)).toBeGreaterThan(1)
    expect(wheelZoomFactor(4, 0)).toBeLessThan(1)
    expect(wheelZoomFactor(0, 0)).toBe(1)
  })

  it('zooms a little for each small pinch event', () => {
    expect(wheelZoomFactor(-4, 0)).toBeCloseTo(Math.exp(0.04))
  })

  it('caps a mouse wheel notch', () => {
    expect(wheelZoomFactor(100, 0)).toBe(wheelZoomFactor(25, 0))
    expect(wheelZoomFactor(-100, 0)).toBe(wheelZoomFactor(-25, 0))
  })

  it('undoes itself: in then out comes back', () => {
    expect(wheelZoomFactor(-10, 0) * wheelZoomFactor(10, 0)).toBeCloseTo(1)
  })

  it('reads lines and pages as pixels', () => {
    expect(wheelZoomFactor(1, 1)).toBe(wheelZoomFactor(16, 0))
    expect(wheelZoomFactor(1, 2)).toBe(wheelZoomFactor(25, 0))
  })
})

// The graph's point under a view point, for a pan relative to a root
// whose anchor (the middle of its top edge) is at the graph's origin
function graphPointAt(
  pan: { x: number; y: number },
  zoom: number,
  point: { x: number; y: number }
) {
  return { x: pan.x + point.x / zoom, y: pan.y + point.y / zoom }
}

describe('zoomAround', () => {
  it('keeps the point under the pointer where it is', () => {
    const pan = { x: 40, y: -24 }
    const point = { x: -120, y: 300 }
    const before = graphPointAt(pan, 1, point)
    const next = zoomAround(pan, 1, 0.5, point)
    const after = graphPointAt(next, 0.5, point)
    expect(after.x).toBeCloseTo(before.x)
    expect(after.y).toBeCloseTo(before.y)
  })

  it('keeps the pan when zooming around the view’s top middle', () => {
    expect(zoomAround({ x: 10, y: 20 }, 1, 2, { x: 0, y: 0 })).toEqual({
      x: 10,
      y: 20,
    })
  })

  it('comes back to the same pan when zooming back', () => {
    const pan = { x: 15, y: -8 }
    const point = { x: 200, y: 150 }
    const back = zoomAround(zoomAround(pan, 1, 1.5, point), 1.5, 1, point)
    expect(back.x).toBeCloseTo(pan.x)
    expect(back.y).toBeCloseTo(pan.y)
  })
})

describe('startView', () => {
  it('starts near the top with nothing above the root', () => {
    expect(startView(false, 80, 600, 1, 24)).toEqual(startPan(1, 24))
    expect(startView(false, 80, 600, 0.5, 24)).toEqual(startPan(0.5, 24))
  })

  it('centres the root in the view with rows above it', () => {
    // The view's top is half the view above the root's middle
    expect(startView(true, 80, 600, 1, 24)).toEqual({ x: 0, y: 40 - 300 })
    // At 50%, the view covers twice as much of the graph
    expect(startView(true, 80, 600, 0.5, 24)).toEqual({ x: 0, y: 40 - 600 })
  })
})

describe('startPan', () => {
  it('puts the root in the middle, the margin below the top at any zoom', () => {
    expect(startPan(1, 24)).toEqual({ x: 0, y: -24 })
    // 24 screen pixels are 48 of the graph's at 50%
    expect(startPan(0.5, 24)).toEqual({ x: 0, y: -48 })
  })
})

describe('fitView', () => {
  const root = { x: 300, y: 0, width: 256 }

  it('scales a large graph down to fit the view with its margin', () => {
    const { zoom } = fitView(
      { width: 2000, height: 1000 },
      root,
      { width: 1048, height: 800 },
      24
    )
    // The width limits it: 1000 / 2000
    expect(zoom).toBe(0.5)
  })

  it('takes the tighter of the two sides', () => {
    const { zoom } = fitView(
      { width: 1000, height: 3000 },
      root,
      { width: 1048, height: 648 },
      24
    )
    expect(zoom).toBe(0.2)
  })

  it('never zooms in past 100%', () => {
    expect(
      fitView(
        { width: 300, height: 200 },
        root,
        { width: 1000, height: 800 },
        24
      ).zoom
    ).toBe(1)
  })

  it('never zooms out past the smallest zoom', () => {
    expect(
      fitView(
        { width: 100_000, height: 200 },
        root,
        { width: 1000, height: 800 },
        24
      ).zoom
    ).toBe(MIN_ZOOM)
  })

  it('shows the graph’s middle, its top the margin below the view’s top', () => {
    const { zoom, pan } = fitView(
      { width: 2000, height: 1000 },
      { x: 300, y: 10, width: 256 },
      { width: 1048, height: 800 },
      24
    )
    // The view's middle is at the graph's middle (x 1000), relative to
    // the root's middle (x 428)
    expect(pan.x).toBe(1000 - 428)
    // The view's top is 24 screen pixels (48 at 50%) above the graph's
    // top, relative to the root's top (y 10)
    expect(zoom).toBe(0.5)
    expect(pan.y).toBe(-48 - 10)
  })

  it('copes with a view smaller than its margins', () => {
    const { zoom } = fitView(
      { width: 500, height: 500 },
      root,
      { width: 10, height: 10 },
      24
    )
    expect(zoom).toBe(MIN_ZOOM)
  })
})
