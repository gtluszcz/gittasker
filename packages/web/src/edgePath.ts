import type { Point } from '@monorepo/web/src/graphLayout'

// How the Graph view draws an edge's route (`graphLayout.ts`, horizontal
// and vertical segments): as one SVG path with rounded corners and, at
// one end or neither, an arrowhead. Pure, for the tests.

// Where an edge's arrowhead is: at its route's first point (`start`), its
// last (`end`), or nowhere (`none`)
export type ArrowEnd = 'start' | 'end' | 'none'

export type EdgeShape = {
  // The line, `d` of a stroked path: from end to end of the route, but
  // only up to the arrowhead's base at the arrowhead's end
  line: string
  // The arrowhead, `d` of a filled path: a triangle whose tip is the
  // route's point at that end; `undefined` with no arrowhead
  arrow: string | undefined
}

// An edge's line width, at 100%
export const EDGE_WIDTH = 1.5

// The arrowhead's length along the edge and its width across
export const ARROW_LENGTH = 7
export const ARROW_WIDTH = 7

// A corner's radius, at most: less where a segment is too short for it
export const CORNER_RADIUS = 8

export function edgeShape(
  points: readonly Point[],
  arrowAt: ArrowEnd,
  radius: number = CORNER_RADIUS
): EdgeShape | undefined {
  const route = withoutRepeats(points)
  if (route.length < 2) return undefined
  if (arrowAt === 'none') {
    return { line: roundedPath(route, radius), arrow: undefined }
  }
  // The arrowhead's end last: a route drawn backwards is the same line
  if (arrowAt === 'start') route.reverse()
  const last = route.at(-1)
  const before = route.at(-2)
  if (last === undefined || before === undefined) return undefined
  // The direction of the last segment, toward the tip
  const length = distance(before, last)
  const dx = (last.x - before.x) / length
  const dy = (last.y - before.y) / length
  // The line stops at the arrowhead's base (or where the last segment
  // starts, when it's shorter than the arrowhead)
  const back = Math.min(ARROW_LENGTH, length)
  const base = { x: last.x - dx * back, y: last.y - dy * back }
  const half = ARROW_WIDTH / 2
  const arrow = [
    `M${format(last.x)} ${format(last.y)}`,
    `L${format(base.x - dy * half)} ${format(base.y + dx * half)}`,
    `L${format(base.x + dy * half)} ${format(base.y - dx * half)}`,
    'Z',
  ].join('')
  return { line: roundedPath([...route.slice(0, -1), base], radius), arrow }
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
