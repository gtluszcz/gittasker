import type { GraphPan } from '@monorepo/web/src/graphPane'

// The Graph canvas's zoom (`components/GraphCanvas.tsx`): a scale, 1 for
// 100% (the board's card size), between `MIN_ZOOM` and `MAX_ZOOM`. Pure:
// the canvas reads the pointer, the pane's size and the layout, and this
// works out the zoom and the pan that keeps the view in place. The pan
// (`GraphPan`) is in the graph's own units (pixels at 100%), so it means
// the same at every zoom.

// About 10% to 200% (the user's default): the largest graphs fit, and a
// card can be read up close
export const MIN_ZOOM = 0.1
export const MAX_ZOOM = 2

// The zoom out and zoom in buttons' stops, like a browser's
export const ZOOM_STEPS: readonly number[] = [
  0.1, 0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2,
]

// Two zooms this close are the same (a zoom reached by pinching rounds to
// a step's percentage)
const SAME_ZOOM = 0.001

// `zoom`, kept in range
export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))
}

// The next stop above (`in`) or below (`out`) `zoom`, or `zoom` itself at
// the end of the range. A zoom between stops goes to the nearest stop
// that way.
export function zoomStep(zoom: number, way: 'in' | 'out'): number {
  if (way === 'in') {
    return ZOOM_STEPS.find((step) => step > zoom + SAME_ZOOM) ?? zoom
  }
  for (let index = ZOOM_STEPS.length - 1; index >= 0; index--) {
    const step = ZOOM_STEPS[index]
    if (step !== undefined && step < zoom - SAME_ZOOM) return step
  }
  return zoom
}

// Whether the zoom can go further that way
export function canZoom(zoom: number, way: 'in' | 'out'): boolean {
  return way === 'in'
    ? zoom < MAX_ZOOM - SAME_ZOOM
    : zoom > MIN_ZOOM + SAME_ZOOM
}

// The zoom as the controls show it: a whole percentage
export function formatZoom(zoom: number): string {
  return `${String(Math.round(zoom * 100))}%`
}

// How far one wheel event zooms, as a factor. Pinching on a trackpad
// sends many small events (a few pixels each); a mouse wheel's notch is a
// large one (around 100 pixels), capped so one notch zooms by about a
// quarter. Scrolling up (a negative `deltaY`, or spreading two fingers)
// zooms in.
const WHEEL_ZOOM_SPEED = 0.01
const WHEEL_MAX_DELTA = 25
// `WheelEvent.deltaMode`: pixels, lines or pages
const LINE_HEIGHT = 16
const PAGE_HEIGHT = 800

export function wheelZoomFactor(deltaY: number, deltaMode: number): number {
  const pixels =
    deltaMode === 1
      ? deltaY * LINE_HEIGHT
      : deltaMode === 2
        ? deltaY * PAGE_HEIGHT
        : deltaY
  const capped = Math.max(-WHEEL_MAX_DELTA, Math.min(WHEEL_MAX_DELTA, pixels))
  return Math.exp(-capped * WHEEL_ZOOM_SPEED)
}

// A point in the view: `x` from the view's middle (right is positive),
// `y` from the view's top, in screen pixels, like `GraphPan`'s
export type ViewPoint = { x: number; y: number }

// The pan that keeps the graph's point under `point` where it is when the
// zoom goes from `zoom` to `next`: zooming around the pointer, or around
// the view's middle for the buttons
export function zoomAround(
  pan: GraphPan,
  zoom: number,
  next: number,
  point: ViewPoint
): GraphPan {
  return {
    x: pan.x + point.x / zoom - point.x / next,
    y: pan.y + point.y / zoom - point.y / next,
  }
}

// The pan that shows a newly picked root: centred, `margin` screen pixels
// below the view's top, at any zoom
export function startPan(zoom: number, margin: number): GraphPan {
  return { x: 0, y: -margin / zoom }
}

// Where a newly picked root's graph starts (the orchestrator's default):
// with nothing above the root, the root centred sideways near the top
// (`startPan`); with rows above it (tasks that list it), the root centred
// in the view, so both sides are in view. `rootHeight` is the root card's
// height at 100%, `viewHeight` the view's in screen pixels.
export function startView(
  rowsAbove: boolean,
  rootHeight: number,
  viewHeight: number,
  zoom: number,
  margin: number
): GraphPan {
  if (!rowsAbove) return startPan(zoom, margin)
  return { x: 0, y: rootHeight / 2 - viewHeight / 2 / zoom }
}

type Size = { width: number; height: number }

// Fitting the whole graph (`graph`, its size at 100%) in the view
// (`view`, with `margin` screen pixels around it): the largest zoom that
// fits, never above 100% nor below `MIN_ZOOM`, and the pan that shows it,
// relative to the root's card (`root`, in the graph): the graph's middle
// in the view's middle, its top `margin` below the view's top. A graph
// that doesn't fit even at `MIN_ZOOM` shows its top middle.
export function fitView(
  graph: Size,
  root: { x: number; y: number; width: number },
  view: Size,
  margin: number
): { zoom: number; pan: GraphPan } {
  const room = (length: number) => Math.max(1, length - 2 * margin)
  const zoom = clampZoom(
    Math.min(
      1,
      graph.width > 0 ? room(view.width) / graph.width : 1,
      graph.height > 0 ? room(view.height) / graph.height : 1
    )
  )
  return {
    zoom,
    pan: {
      x: graph.width / 2 - (root.x + root.width / 2),
      y: -margin / zoom - root.y,
    },
  }
}

// How much of the pane the drawing always covers, along each side, however
// far it's panned (or all of the drawing, if it's smaller): a quarter, so
// the graph can't be lost off the edge
export const KEEP_IN_VIEW = 0.25

// The free room around the drawing on each side, along one axis, in
// screen pixels: `drawn` is the drawing's length at the zoom, `view` the
// pane's. The canvas scrolls over the drawing with this room before and
// after it, so the drawing can be panned anywhere in the pane, at any zoom
// and whatever its size, until only `KEEP_IN_VIEW` of the pane (or the
// whole drawing) is left in view at an edge.
export function scrollRoom(drawn: number, view: number): number {
  return Math.max(0, view - Math.min(drawn, view * KEEP_IN_VIEW))
}
