import type { Point } from '@monorepo/web/src/graphLayout'

// How the Graph view draws an edge's route (`graphLayout.ts`, horizontal
// and vertical segments): as one SVG path with rounded corners and an
// arrowhead at its first point. A route runs from the task that lists a
// blocker to the blocker (`GraphEdge`), so the arrowhead is at the blocked
// task (the user's words: "the blocked links should have an arrow that
// points from the blocking node to the blocked"). Pure, for the tests.

export type EdgeShape = {
  // The line, `d` of a stroked path: from the arrowhead's base to the end
  // of the route, so a dashed line's first dash touches the arrowhead
  line: string
  // The arrowhead, `d` of a filled path: a triangle whose tip is the
  // route's first point
  arrow: string
}

// An edge's line width, at 100%
export const EDGE_WIDTH = 1.5

// The arrowhead's length along the edge and its width across
export const ARROW_LENGTH = 7
export const ARROW_WIDTH = 7

// A corner's radius, at most: less where a segment is too short for it
export const CORNER_RADIUS = 8

// A dashed line's dashes and the gaps between them, at 100%
export const EDGE_DASH = { dash: 6, gap: 4 }

// The same, on screen, at least: zoomed far out a line has to stay dashed
// rather than blur into a solid one, also where it's only a few pixels long
export const EDGE_DASH_MIN = { dash: 3, gap: 2 }

// A dashed line's `stroke-dasharray`, in the graph's units (the drawing is
// laid out at 100% and scaled by `zoom`): it scales with the drawing, until
// it reaches `EDGE_DASH_MIN` on screen
export function edgeDashes(zoom: number): string {
  const { dash, gap } = EDGE_DASH
  const least = EDGE_DASH_MIN
  return `${String(Math.max(dash, least.dash / zoom))} ${String(Math.max(gap, least.gap / zoom))}`
}

export function edgeShape(
  points: readonly Point[],
  radius: number = CORNER_RADIUS
): EdgeShape | undefined {
  const route = withoutRepeats(points)
  const tip = route[0]
  const next = route[1]
  if (tip === undefined || next === undefined) return undefined
  // The direction of the first segment, toward the tip
  const length = distance(next, tip)
  const dx = (tip.x - next.x) / length
  const dy = (tip.y - next.y) / length
  // The line starts at the arrowhead's base (or where the first segment
  // ends, when it's shorter than the arrowhead)
  const back = Math.min(ARROW_LENGTH, length)
  const base = { x: tip.x - dx * back, y: tip.y - dy * back }
  const half = ARROW_WIDTH / 2
  const arrow = [
    `M${format(tip.x)} ${format(tip.y)}`,
    `L${format(base.x - dy * half)} ${format(base.y + dx * half)}`,
    `L${format(base.x + dy * half)} ${format(base.y - dx * half)}`,
    'Z',
  ].join('')
  return { line: roundedPath([base, ...route.slice(1)], radius), arrow }
}

// A path through `points` with each corner rounded (a quadratic curve,
// which for a right angle looks like a quarter circle), its radius at most
// half of each segment beside it, so two corners never overlap
export function roundedPath(points: readonly Point[], radius: number): string {
  const route = withoutRepeats(points)
  const first = route[0]
  if (first === undefined) return ''
  const parts = [`M${format(first.x)} ${format(first.y)}`]
  for (let index = 1; index < route.length - 1; index++) {
    const previous = route[index - 1]
    const corner = route[index]
    const next = route[index + 1]
    if (previous === undefined || corner === undefined || next === undefined) {
      continue
    }
    const r = Math.min(
      radius,
      distance(previous, corner) / 2,
      distance(corner, next) / 2
    )
    const into = towards(corner, previous, r)
    const out = towards(corner, next, r)
    parts.push(
      `L${format(into.x)} ${format(into.y)}`,
      `Q${format(corner.x)} ${format(corner.y)} ${format(out.x)} ${format(out.y)}`
    )
  }
  const end = route.at(-1)
  if (end !== undefined && route.length > 1) {
    parts.push(`L${format(end.x)} ${format(end.y)}`)
  }
  return parts.join('')
}

// The points with each one equal to the one before dropped, so every
// segment has a length (and a direction)
function withoutRepeats(points: readonly Point[]): Point[] {
  return points.filter((point, index) => {
    const previous = points[index - 1]
    return previous === undefined || distance(previous, point) > 0.01
  })
}

function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

// The point `length` from `from` towards `to`
function towards(from: Point, to: Point, length: number): Point {
  const total = distance(from, to)
  return {
    x: from.x + ((to.x - from.x) / total) * length,
    y: from.y + ((to.y - from.y) / total) * length,
  }
}

// A coordinate in a path: at most two decimals, no trailing zeros
function format(value: number): string {
  return String(Math.round(value * 100) / 100)
}
