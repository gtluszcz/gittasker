// Where the Graph view draws its nodes and edges: a layered layout, the
// layers given (one under another, from the top), and orthogonal edges
// (horizontal and vertical segments) that never pass through a node. Pure
// and synchronous: the view measures the nodes, then lays them out here.
//
// How it works:
// 1. Each layer is a row. The nodes of a row are ordered to keep crossings
//    low (the barycenter heuristic, sweeping down and up), then spaced
//    evenly, each row centred on the same vertical axis.
// 2. Between a row and the next is a channel, where edges run sideways.
//    An edge leaves its source from the bottom and runs in the channel
//    under it: down to a node in the next row (entering its top), or
//    back up into a node of the same row (entering its bottom). Any other
//    edge (up to an earlier row, or down past a row) goes to a lane, a
//    vertical track outside every row, on the side it's closer to, along
//    it to the channel next to its target, and into the target from
//    there.
// 3. Each edge has its own port on a node's side, spread along the side in
//    the order of where the edges go. In a channel, each sideways segment
//    gets a track (a height), so no two segments overlap; segments are
//    stacked in the order that crosses the fewest others, and the channel
//    is as tall as its tracks need.

export type Point = { x: number; y: number }
export type Rect = { x: number; y: number; width: number; height: number }

// A node to lay out: its layer (0 at the top), and its size as drawn
export type LayoutNode = {
  id: string
  layer: number
  width: number
  height: number
}

// An edge to lay out, from one node to another (or the same one)
export type LayoutEdge = { from: string; to: string }

export type GraphLayout = {
  // The drawing's size; every node and edge is inside it, from (0, 0)
  width: number
  height: number
  // Each node's box, by id
  nodes: ReadonlyMap<string, Rect>
  // Each edge's route, in the order of the edges given: from a point on its
  // source's border to one on its target's, every segment horizontal or
  // vertical
  edges: readonly (readonly Point[])[]
}

// The distances the layout keeps, in pixels
export type LayoutSpacing = {
  // Between two nodes side by side in a row
  nodeGap: number
  // The least height of a channel between two rows
  channelMin: number
  // From a row to the first track of the channel under it, and from the
  // last track to the next row
  channelPadding: number
  // Between two tracks of a channel, and between two lanes
  trackGap: number
  // From the outermost node to the first lane
  laneMargin: number
  // Between two ports on a node's side, at most; the ports of a side keep
  // `portMargin` away from its corners
  portGap: number
  portMargin: number
}

export const DEFAULT_SPACING: LayoutSpacing = {
  nodeGap: 32,
  channelMin: 48,
  channelPadding: 16,
  trackGap: 10,
  laneMargin: 24,
  portGap: 14,
  portMargin: 16,
}

// How many down-and-up sweeps the node order gets
const ORDER_SWEEPS = 8

// Two sideways segments of a channel this close at their ends still need
// different tracks, so they don't look joined
const SEGMENT_SEPARATION = 6

// Under this, a segment is no segment: the edge goes straight down
const STRAIGHT = 0.5

export function layoutGraph(
  nodes: readonly LayoutNode[],
  edges: readonly LayoutEdge[],
  spacing: LayoutSpacing = DEFAULT_SPACING
): GraphLayout {
  if (nodes.length === 0) {
    return { width: 0, height: 0, nodes: new Map(), edges: [] }
  }
  const byId = new Map(nodes.map((node) => [node.id, node]))
  // Edges between known nodes; an edge to a node that isn't given has no
  // route
  const known = edges.filter((edge) => byId.has(edge.from) && byId.has(edge.to))

  // 1. Rows: the layers, from the top, each node's row its layer's index
  const layerValues = [...new Set(nodes.map((node) => node.layer))].sort(
    (a, b) => a - b
  )
  const rowOf = new Map(
    nodes.map((node) => [node.id, layerValues.indexOf(node.layer)])
  )
  const row = (id: string) => rowOf.get(id) ?? 0
  const rows = orderRows(
    layerValues.map((_, index) =>
      nodes.filter((node) => row(node.id) === index).map((node) => node.id)
    ),
    known.map((edge) => ({ from: edge.from, to: edge.to })),
    row
  )

  // Sideways: each row centred on x = 0, its nodes evenly spaced
  const left = new Map<string, number>()
  for (const ids of rows) {
    const total =
      ids.reduce((sum, id) => sum + (byId.get(id)?.width ?? 0), 0) +
      spacing.nodeGap * (ids.length - 1)
    let x = -total / 2
    for (const id of ids) {
      left.set(id, x)
      x += (byId.get(id)?.width ?? 0) + spacing.nodeGap
    }
  }
  const width = (id: string) => byId.get(id)?.width ?? 0
  const height = (id: string) => byId.get(id)?.height ?? 0
  const leftOf = (id: string) => left.get(id) ?? 0
  const centerOf = (id: string) => leftOf(id) + width(id) / 2
  const nodesLeft = Math.min(...nodes.map((node) => leftOf(node.id)))
  const nodesRight = Math.max(
    ...nodes.map((node) => leftOf(node.id) + width(node.id))
  )

  // 2. Each edge's route through the channels. Channel `c` is under row `c`.
  const routes = known.map((edge): Route => {
    const from = row(edge.from)
    const to = row(edge.to)
    if (to === from + 1) return { kind: 'down', channel: from }
    if (to === from) return { kind: 'same', channel: from }
    return {
      kind: 'lane',
      sourceChannel: from,
      // Into the target's top from the channel above it, when it's further
      // down; into its bottom from the channel under it, when it's higher
      targetChannel: to > from ? to - 1 : to,
      entersTop: to > from,
      side:
        (centerOf(edge.from) + centerOf(edge.to)) / 2 <= 0 ? 'left' : 'right',
      lane: 0,
    }
  })
  assignLanes(routes)
  const laneX = (route: LaneRoute) =>
    route.side === 'left'
      ? nodesLeft - spacing.laneMargin - route.lane * spacing.trackGap
      : nodesRight + spacing.laneMargin + route.lane * spacing.trackGap

  // 3. Ports: each edge's own point on its nodes' sides
  const ports = placePorts(known, routes, {
    width,
    centerOf,
    leftOf,
    laneX,
    spacing,
  })

  // Each channel's sideways segments, and their tracks
  const channels: Segment[][] = rows.map(() => [])
  known.forEach((_, index) => {
    const route = routes[index]
    const port = ports[index]
    if (route === undefined || port === undefined) return
    if (route.kind === 'down') {
      channels[route.channel]?.push({
        edge: index,
        part: 0,
        ends: [
          { x: port.source, toward: 'up' },
          { x: port.target, toward: 'down' },
        ],
      })
    } else if (route.kind === 'same') {
      channels[route.channel]?.push({
        edge: index,
        part: 0,
        ends: [
          { x: port.source, toward: 'up' },
          { x: port.target, toward: 'up' },
        ],
      })
    } else {
      const x = laneX(route)
      const laneGoesDown = route.targetChannel > route.sourceChannel
      channels[route.sourceChannel]?.push({
        edge: index,
        part: 0,
        ends: [
          { x: port.source, toward: 'up' },
          { x, toward: laneGoesDown ? 'down' : 'up' },
        ],
      })
      channels[route.targetChannel]?.push({
        edge: index,
        part: 1,
        ends: [
          { x, toward: laneGoesDown ? 'up' : 'down' },
          { x: port.target, toward: route.entersTop ? 'down' : 'up' },
        ],
      })
    }
  })
  // By edge and part, the track of each segment that has one
  const trackOf = new Map<string, number>()
  const trackCounts = channels.map((segments) => {
    const tracks = assignTracks(
      segments.filter(
        (segment) => Math.abs(segment.ends[0].x - segment.ends[1].x) >= STRAIGHT
      )
    )
    let count = 0
    for (const [segment, track] of tracks) {
      trackOf.set(`${String(segment.edge)}:${String(segment.part)}`, track)
      count = Math.max(count, track + 1)
    }
    return count
  })

  // 4. Downwards: rows and channels one under another. A row is as tall as
  // its tallest node, its nodes at its top. The last channel is there
  // only for edges that turn back up from the last row.
  const rowTop: number[] = []
  const channelTop: number[] = []
  const channelHeight: number[] = []
  let y = 0
  rows.forEach((ids, index) => {
    rowTop.push(y)
    y += Math.max(...ids.map(height))
    channelTop.push(y)
    const tracks = trackCounts[index] ?? 0
    const last = index === rows.length - 1
    const needed =
      tracks === 0
        ? 0
        : 2 * spacing.channelPadding + (tracks - 1) * spacing.trackGap
    const channel =
      last && tracks === 0 ? 0 : Math.max(spacing.channelMin, needed)
    channelHeight.push(channel)
    y += channel
  })
  const drawingHeight = y
  const trackY = (channel: number, track: number) => {
    const tracks = trackCounts[channel] ?? 1
    const top = channelTop[channel] ?? 0
    const free = (channelHeight[channel] ?? 0) - (tracks - 1) * spacing.trackGap
    return top + free / 2 + track * spacing.trackGap
  }
  const topOf = (id: string) => rowTop[row(id)] ?? 0
  const bottomOf = (id: string) => topOf(id) + height(id)

  // 5. The routes as points, then everything moved right so the drawing
  // starts at x = 0, kept symmetric about the rows' axis
  const lanesRight = Math.max(
    nodesRight,
    ...routes.map((route) => (route.kind === 'lane' ? laneX(route) : -Infinity))
  )
  const lanesLeft = Math.min(
    nodesLeft,
    ...routes.map((route) => (route.kind === 'lane' ? laneX(route) : Infinity))
  )
  const half = Math.max(-lanesLeft, lanesRight)
  const routed = known.map((edge, index): Point[] => {
    const route = routes[index]
    const port = ports[index]
    if (route === undefined || port === undefined) return []
    const track = (part: number) =>
      trackOf.get(`${String(index)}:${String(part)}`)
    const start = { x: port.source, y: bottomOf(edge.from) }
    if (route.kind === 'down') {
      const end = { x: port.target, y: topOf(edge.to) }
      const t = track(0)
      if (t === undefined) return [start, { x: start.x, y: end.y }]
      const ty = trackY(route.channel, t)
      return [start, { x: start.x, y: ty }, { x: end.x, y: ty }, end]
    }
    if (route.kind === 'same') {
      const ty = trackY(route.channel, track(0) ?? 0)
      const end = { x: port.target, y: bottomOf(edge.to) }
      return [start, { x: start.x, y: ty }, { x: end.x, y: ty }, end]
    }
    const x = laneX(route)
    const y1 = trackY(route.sourceChannel, track(0) ?? 0)
    const y2 = trackY(route.targetChannel, track(1) ?? 0)
    const end = {
      x: port.target,
      y: route.entersTop ? topOf(edge.to) : bottomOf(edge.to),
    }
    return [
      start,
      { x: start.x, y: y1 },
      { x, y: y1 },
      { x, y: y2 },
      { x: end.x, y: y2 },
      end,
    ]
  })
  // Edges in the order given, those between unknown nodes with no route
  let next = 0
  const edgeRoutes = edges.map((edge) =>
    byId.has(edge.from) && byId.has(edge.to) ? (routed[next++] ?? []) : []
  )

  return {
    width: 2 * half,
    height: drawingHeight,
    nodes: new Map(
      nodes.map((node) => [
        node.id,
        {
          x: leftOf(node.id) + half,
          y: topOf(node.id),
          width: node.width,
          height: node.height,
        },
      ])
    ),
    edges: edgeRoutes.map((points) =>
      points.map((point) => ({ x: point.x + half, y: point.y }))
    ),
  }
}

// How an edge goes: within one channel (to the next row, or back into its
// own), or through a lane between two channels
type LaneRoute = {
  kind: 'lane'
  sourceChannel: number
  targetChannel: number
  entersTop: boolean
  side: 'left' | 'right'
  // Its lane on its side: 0 nearest the nodes
  lane: number
}
type Route =
  | { kind: 'down'; channel: number }
  | { kind: 'same'; channel: number }
  | LaneRoute

// A sideways segment of an edge in a channel. Each end has a vertical
// leaving the channel `toward` the row above it (`up`) or below (`down`).
// `part`: an edge through a lane has two segments, 0 near its source.
type Segment = {
  edge: number
  part: number
  ends: readonly [SegmentEnd, SegmentEnd]
}
type SegmentEnd = { x: number; toward: 'up' | 'down' }

// The node order of each row, to keep crossings low: the barycenter
// heuristic, which sorts a row by the mean position of each node's
// neighbours in the row above (sweeping down) or below (sweeping up), a few
// times, keeping the order with the fewest crossings. Only edges between
// neighbouring rows count. Deterministic: ties keep the current order.
export function orderRows(
  rows: readonly (readonly string[])[],
  edges: readonly LayoutEdge[],
  rowOf: (id: string) => number
): string[][] {
  // Neighbours in the row above and below, each edge either way
  const above = new Map<string, string[]>()
  const below = new Map<string, string[]>()
  const add = (map: Map<string, string[]>, id: string, other: string) => {
    const list = map.get(id)
    if (list === undefined) map.set(id, [other])
    else list.push(other)
  }
  const adjacent: [string, string][] = []
  for (const { from, to } of edges) {
    let upper: string
    let lower: string
    if (rowOf(to) === rowOf(from) + 1) [upper, lower] = [from, to]
    else if (rowOf(from) === rowOf(to) + 1) [upper, lower] = [to, from]
    else continue
    add(below, upper, lower)
    add(above, lower, upper)
    adjacent.push([upper, lower])
  }

  let order = rows.map((ids) => [...ids])
  let best = order.map((ids) => [...ids])
  let bestCrossings = countCrossings(order, adjacent, rowOf)
  for (let sweep = 0; sweep < ORDER_SWEEPS; sweep++) {
    for (let index = 1; index < order.length; index++) {
      order[index] = sortByBarycenter(order, index, above)
    }
    for (let index = order.length - 2; index >= 0; index--) {
      order[index] = sortByBarycenter(order, index, below)
    }
    const crossings = countCrossings(order, adjacent, rowOf)
    if (crossings < bestCrossings) {
      bestCrossings = crossings
      best = order.map((ids) => [...ids])
    }
    if (bestCrossings === 0) break
  }
  order = best
  return order
}

// A node's position in its row, centred on 0 (so rows of different sizes
// line up on their middles)
function positions(order: readonly (readonly string[])[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const ids of order) {
    ids.forEach((id, index) => {
      map.set(id, index - (ids.length - 1) / 2)
    })
  }
  return map
}

// Row `index` sorted by its nodes' neighbours' mean position; a node with
// no neighbours there keeps its own position
function sortByBarycenter(
  order: readonly (readonly string[])[],
  index: number,
  neighbours: ReadonlyMap<string, readonly string[]>
): string[] {
  const position = positions(order)
  const ids = order[index] ?? []
  const keyed = ids.map((id, current) => {
    const others = neighbours.get(id) ?? []
    const own = position.get(id) ?? 0
    const key =
      others.length === 0
        ? own
        : others.reduce((sum, other) => sum + (position.get(other) ?? 0), 0) /
          others.length
    return { id, key, current }
  })
  keyed.sort((a, b) => a.key - b.key || a.current - b.current)
  return keyed.map(({ id }) => id)
}

// How many pairs of edges between neighbouring rows cross
function countCrossings(
  order: readonly (readonly string[])[],
  adjacent: readonly (readonly [string, string])[],
  rowOf: (id: string) => number
): number {
  const position = positions(order)
  let crossings = 0
  for (let i = 0; i < adjacent.length; i++) {
    for (let j = i + 1; j < adjacent.length; j++) {
      const a = adjacent[i]
      const b = adjacent[j]
      if (a === undefined || b === undefined) continue
      if (rowOf(a[0]) !== rowOf(b[0])) continue
      const top = (position.get(a[0]) ?? 0) - (position.get(b[0]) ?? 0)
      const bottom = (position.get(a[1]) ?? 0) - (position.get(b[1]) ?? 0)
      if (top * bottom < 0) crossings++
    }
  }
  return crossings
}

// Each lane edge's lane on its side: the shortest spans nearest the nodes,
// each in the first lane where it doesn't share a channel with another
// (two edges in one lane would run along each other there)
function assignLanes(routes: readonly Route[]) {
  const lanes = routes
    .map((route, index) => ({ route, index }))
    .filter(
      (item): item is { route: LaneRoute; index: number } =>
        item.route.kind === 'lane'
    )
  const span = (route: LaneRoute) =>
    [
      Math.min(route.sourceChannel, route.targetChannel),
      Math.max(route.sourceChannel, route.targetChannel),
    ] as const
  lanes.sort(
    (a, b) =>
      span(a.route)[1] -
        span(a.route)[0] -
        (span(b.route)[1] - span(b.route)[0]) || a.index - b.index
  )
  const taken: { side: string; lane: number; from: number; to: number }[] = []
  for (const { route } of lanes) {
    const [from, to] = span(route)
    let lane = 0
    while (
      taken.some(
        (other) =>
          other.side === route.side &&
          other.lane === lane &&
          other.from <= to &&
          from <= other.to
      )
    ) {
      lane++
    }
    route.lane = lane
    taken.push({ side: route.side, lane, from, to })
  }
}

// Each edge's ports: the x of its point on its source's bottom and on its
// target's top or bottom. A side's ports are spread around its middle,
// `portGap` apart (closer when there are too many for the side), in the
// order of where their edges go, so they don't cross right away.
function placePorts(
  edges: readonly LayoutEdge[],
  routes: readonly Route[],
  geometry: {
    width: (id: string) => number
    centerOf: (id: string) => number
    leftOf: (id: string) => number
    laneX: (route: LaneRoute) => number
    spacing: LayoutSpacing
  }
): { source: number; target: number }[] {
  const { width, centerOf, laneX, spacing } = geometry
  type Port = { edge: number; end: 'source' | 'target'; toward: number }
  const sides = new Map<string, Port[]>()
  const add = (node: string, side: 'top' | 'bottom', port: Port) => {
    const key = `${side}\n${node}`
    const list = sides.get(key)
    if (list === undefined) sides.set(key, [port])
    else list.push(port)
  }
  edges.forEach((edge, index) => {
    const route = routes[index]
    if (route === undefined) return
    const sourceToward =
      route.kind === 'lane' ? laneX(route) : centerOf(edge.to)
    const targetToward =
      route.kind === 'lane' ? laneX(route) : centerOf(edge.from)
    add(edge.from, 'bottom', {
      edge: index,
      end: 'source',
      toward: sourceToward,
    })
    const targetSide =
      route.kind === 'down' || (route.kind === 'lane' && route.entersTop)
        ? 'top'
        : 'bottom'
    add(edge.to, targetSide, {
      edge: index,
      end: 'target',
      toward: targetToward,
    })
  })

  const placed = edges.map(() => ({ source: 0, target: 0 }))
  for (const [key, ports] of sides) {
    const node = key.slice(key.indexOf('\n') + 1)
    ports.sort(
      (a, b) =>
        a.toward - b.toward ||
        a.edge - b.edge ||
        (a.end === b.end ? 0 : a.end === 'source' ? -1 : 1)
    )
    const room = Math.max(0, width(node) - 2 * spacing.portMargin)
    const gap =
      ports.length < 2
        ? 0
        : Math.min(spacing.portGap, room / (ports.length - 1))
    const start = centerOf(node) - (gap * (ports.length - 1)) / 2
    ports.forEach((port, index) => {
      const entry = placed[port.edge]
      if (entry !== undefined) entry[port.end] = start + index * gap
    })
  }
  return placed
}

// Each segment's track in its channel, 0 at the top. The segments are
// stacked in the order that crosses the fewest others (each inserted where
// it adds the fewest crossings), then each takes the first track below
// every segment before it that it overlaps sideways, so channels stay
// low.
function assignTracks(segments: readonly Segment[]): Map<Segment, number> {
  const interval = (segment: Segment) =>
    [
      Math.min(segment.ends[0].x, segment.ends[1].x),
      Math.max(segment.ends[0].x, segment.ends[1].x),
    ] as const
  const overlaps = (a: Segment, b: Segment) => {
    const [aLeft, aRight] = interval(a)
    const [bLeft, bRight] = interval(b)
    return (
      aLeft < bRight + SEGMENT_SEPARATION && bLeft < aRight + SEGMENT_SEPARATION
    )
  }
  // The crossings if `upper` is on a track above `lower`: `lower`'s
  // verticals going up pass through `upper`'s segment, and `upper`'s going
  // down pass through `lower`'s
  const crossings = (upper: Segment, lower: Segment) => {
    const inside = (x: number, segment: Segment) => {
      const [left, right] = interval(segment)
      return left < x && x < right
    }
    let count = 0
    for (const end of lower.ends) {
      if (end.toward === 'up' && inside(end.x, upper)) count++
    }
    for (const end of upper.ends) {
      if (end.toward === 'down' && inside(end.x, lower)) count++
    }
    return count
  }

  const initial = [...segments].sort((a, b) => {
    const [aLeft, aRight] = interval(a)
    const [bLeft, bRight] = interval(b)
    return (
      aLeft - bLeft || aRight - bRight || a.edge - b.edge || a.part - b.part
    )
  })
  const stack: Segment[] = []
  for (const segment of initial) {
    let bestIndex = 0
    let bestCost = Infinity
    for (let index = 0; index <= stack.length; index++) {
      let cost = 0
      stack.forEach((other, position) => {
        cost +=
          position < index
            ? crossings(other, segment)
            : crossings(segment, other)
      })
      if (cost < bestCost) {
        bestCost = cost
        bestIndex = index
      }
    }
    stack.splice(bestIndex, 0, segment)
  }

  const tracks = new Map<Segment, number>()
  stack.forEach((segment, index) => {
    let track = 0
    for (const other of stack.slice(0, index)) {
      if (overlaps(segment, other)) {
        track = Math.max(track, (tracks.get(other) ?? 0) + 1)
      }
    }
    tracks.set(segment, track)
  })
  return tracks
}
