import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { CSSProperties, RefObject } from 'react'
import { flushSync } from 'react-dom'
import { TaskCard, taskCard } from '@monorepo/web/src/components/TaskCard'
import { EDGE_WIDTH, edgeDashes, edgeShape } from '@monorepo/web/src/edgePath'
import type { EdgeShape } from '@monorepo/web/src/edgePath'
import {
  dimmedNodes,
  edgeHitWidth,
  edgeKey,
  graphHighlight,
} from '@monorepo/web/src/graphHover'
import type { HoverTarget } from '@monorepo/web/src/graphHover'
import { layoutGraph } from '@monorepo/web/src/graphLayout'
import type { GraphLayout, Rect } from '@monorepo/web/src/graphLayout'
import { GRAPH_MARGIN } from '@monorepo/web/src/graphPane'
import type { GraphPan } from '@monorepo/web/src/graphPane'
import {
  clampZoom,
  fitView,
  scrollRoom,
  startPan,
  startView,
  wheelZoomFactor,
  zoomAround,
} from '@monorepo/web/src/graphZoom'
import type { ViewPoint } from '@monorepo/web/src/graphZoom'
import { isEdgeCleared } from '@monorepo/web/src/taskGraph'
import type {
  GraphEdge,
  GraphNode,
  TaskGraph,
} from '@monorepo/web/src/taskGraph'
import { unblockedBorderWidth } from '@monorepo/web/src/unblockedTasks'

// A task node's width: a board column's (16rem), so a node is a board card
// as the narrowest column draws it
const NODE_WIDTH = 256

// How long the pan waits after the last scroll or zoom before it's saved
// in the pane's state (saving re-renders the pane screen, so not on every
// frame)
const PAN_SAVE_DELAY = 200

// What the zoom controls ask of the canvas (`GraphView` holds it)
export type GraphCanvasControls = {
  // Zooms to `zoom` (kept in range) around the view's middle
  zoomTo: (zoom: number) => void
  // Zooms to fit the whole graph in the pane (never above 100%), showing
  // all of it
  fit: () => void
  // The pan as it is now, even before it's saved in the pane's state (a
  // root left within moments of a scroll), for the history of roots;
  // `undefined` before a new root's start view is worked out
  pan: () => GraphPan | undefined
}

// The Graph's canvas: the nodes where `layoutGraph` puts them, the edges
// under them, in a scroller that pans in every direction, by scrolling
// (trackpad or mouse wheel) or by dragging the background, freely: room
// around the drawing (`scrollRoom`) lets it go anywhere in the pane, at
// any zoom and whatever its size, until only a quarter of the pane (or
// the whole drawing, if it's smaller) is left in view at an edge. It zooms
// (`zoom`, `graphZoom.ts`) by pinching on a trackpad or Ctrl/Cmd + wheel,
// around the pointer, or from the zoom controls (`controls`). The nodes
// are drawn first, unplaced and hidden, to measure them; the layout
// follows from their sizes before anything is painted, and again whenever
// one changes size (a title edited, the eye button's choice). The drawing
// is laid out at 100% and scaled as a whole (a CSS transform), so the
// layout is the same at every zoom. The pan (`GraphPan`, relative to the
// root's card, in the graph's units) is the pane's: worked out for a new
// root once its graph is first laid out (`startView`: near the top, or
// the root centred when there are rows above it), applied when the
// canvas opens, when the graph's layout or the zoom changes and when the
// pane is resized, so the root stays where it was in the view; saved
// after the view is scrolled or zoomed. The zoom itself is `GraphView`'s.
export function GraphCanvas({
  ref,
  controls,
  graph,
  unblocked,
  pan,
  onPanChange,
  zoom,
  onZoomChange,
  onOpenTask,
  onMakeRoot,
  focusRoot,
}: {
  // The scroller, where the dialog looks for the node to focus
  ref: RefObject<HTMLDivElement | null>
  controls: RefObject<GraphCanvasControls | null>
  graph: TaskGraph
  // The ids of the tasks whose cards are marked (`findUnblockedTasks`). The
  // mark changes how a card looks, never its size, so nothing here moves.
  unblocked: ReadonlySet<string>
  // The pan the canvas opens with; `undefined`: a new root's start
  // (`startView`), once the graph is laid out
  pan: GraphPan | undefined
  onPanChange: (pan: GraphPan) => void
  zoom: number
  onZoomChange: (zoom: number) => void
  onOpenTask: (taskId: string) => void
  // A task card's Shift+click or Shift+Enter (`rootGesture.ts`)
  onMakeRoot: (taskId: string) => void
  // Whether the root's card takes the focus once the canvas is first laid
  // out (a root picked from a card that had it); read when it opens
  focusRoot: boolean
}) {
  const scroller = ref
  // The drawing's box: as large as the drawing at the zoom
  const sizer = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const sizes = useNodeSizes(list, graph.nodes)
  const layout = useMemo(() => {
    const nodes = []
    for (const node of graph.nodes) {
      const size = sizes.get(node.id)
      // Not measured yet: no layout, nothing shown
      if (size === undefined) return undefined
      nodes.push({ id: node.id, layer: node.layer, ...size })
    }
    return layoutGraph(nodes, graph.edges)
  }, [graph, sizes])
  const rootId = graph.nodes[0]?.id
  const rowsAbove = graph.nodes.some((node) => node.layer < 0)
  const viewSize = useViewSize(scroller)

  const view = useView({
    scroller,
    sizer,
    layout,
    rootId,
    rowsAbove,
    pan,
    onPanChange,
    zoom,
    onZoomChange,
    viewSize,
  })
  useImperativeHandle(controls, () => view, [view])
  // The root's card is focusable once it's placed (not hidden any more);
  // without scrolling, so the view stays where `useView` put it
  const focusing = useRef(focusRoot)
  useLayoutEffect(() => {
    if (!focusing.current || layout === undefined || rootId === undefined) {
      return
    }
    focusing.current = false
    taskCard(scroller.current, rootId)?.focus({ preventScroll: true })
  }, [scroller, layout, rootId])
  const [dragging, setDragging] = useDragToPan(scroller)
  const width = layout?.width ?? 0
  const height = layout?.height ?? 0
  // The free room around the drawing, so it pans anywhere in the pane
  const room = {
    x: scrollRoom(width * zoom, viewSize?.width ?? 0),
    y: scrollRoom(height * zoom, viewSize?.height ?? 0),
  }

  return (
    <div
      ref={scroller}
      tabIndex={0}
      aria-label="Task graph"
      onPointerDown={(event) => {
        // The background only: nodes have their own clicks
        if (
          event.button !== 0 ||
          (event.target instanceof Element && event.target.closest('li'))
        ) {
          return
        }
        // No text selection while dragging
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        setDragging({
          x: event.clientX,
          y: event.clientY,
          left: event.currentTarget.scrollLeft,
          top: event.currentTarget.scrollTop,
        })
      }}
      className={`h-full overflow-auto outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-system-blue ${dragging === undefined ? 'cursor-grab' : 'cursor-grabbing'}`}
    >
      {/* The drawing with free room around it (`scrollRoom`): the pan
          puts it anywhere in the pane, at any zoom, keeping some of it in
          view */}
      <div
        style={{ padding: `${String(room.y)}px ${String(room.x)}px` }}
        className="w-max"
      >
        <div
          ref={sizer}
          style={{ width: width * zoom, height: height * zoom }}
          className="relative"
        >
          {/* Laid out at 100%, scaled to the zoom from its top left
              corner: nodes, edges and spacing together, the text drawn
              sharp at the new size */}
          <div
            style={{
              width,
              height,
              transform: zoom === 1 ? undefined : `scale(${String(zoom)})`,
            }}
            className="absolute top-0 left-0 origin-top-left"
          >
            {layout !== undefined && (
              <Edges
                layout={layout}
                nodes={graph.nodes}
                edges={graph.edges}
                zoom={zoom}
                list={list}
                dragging={dragging !== undefined}
              />
            )}
            {/* In the traversal's order, layer by layer. Before the
                layout, unplaced and hidden, to be measured. A node the
                hovered edge or card doesn't light is dimmed
                (`data-dimmed`, set by `Edges`) */}
            <ul
              ref={list}
              aria-label="Tasks in the graph"
              style={
                {
                  '--unblocked-border': `${String(unblockedBorderWidth(zoom))}px`,
                } as CSSProperties
              }
              className={`[&>li]:cursor-default ${DIM_NODES}`}
            >
              {graph.nodes.map((node) => {
                const rect = layout?.nodes.get(node.id)
                const style = nodeStyle(rect, node.kind === 'task')
                return node.kind === 'task' ? (
                  <TaskCard
                    key={node.id}
                    task={node.task}
                    unblocked={unblocked.has(node.id)}
                    onOpen={onOpenTask}
                    onMakeRoot={onMakeRoot}
                    style={style}
                  />
                ) : (
                  <Placeholder key={node.id} node={node} style={style} />
                )
              })}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

// Where a node is drawn: at its place in the layout, or, before there is
// one, hidden in the corner. A task's card is a board column wide; a
// placeholder as wide as its text (`w-max`, set by `Placeholder`).
function nodeStyle(rect: Rect | undefined, isTask: boolean) {
  return {
    position: 'absolute' as const,
    left: rect?.x ?? 0,
    top: rect?.y ?? 0,
    width: isTask ? NODE_WIDTH : undefined,
    visibility: rect === undefined ? ('hidden' as const) : undefined,
  }
}

// An id listed with no task to show: a small node saying so, like the
// task dialog's Blocked by row, with the id
function Placeholder({
  node,
  style,
}: {
  node: GraphNode
  style: ReturnType<typeof nodeStyle>
}) {
  return (
    <li
      style={style}
      className="w-max max-w-64 rounded-xl border border-dashed border-separator px-3 py-2 text-xs text-label-secondary"
    >
      <p>
        {node.kind === 'unreadable'
          ? 'The task’s file can’t be read'
          : 'No task with this id'}
      </p>
      <p className="mt-0.5 truncate font-mono text-label-tertiary">{node.id}</p>
    </li>
  )
}

// How dimmed cards and lines look while an edge or a card is hovered: 40%
// opacity (the user's decisions: "dim other lines and other cards, like
// opacity 60%", then, in review, "increase the dim to like 40%"), with a
// short fade in and out. `DIM_NODES` goes on the nodes' list: its items
// marked `data-dimmed` fade. `DIM_EDGES` goes on the lines' group, and
// `DIMMED_EDGES` too while something is hovered.
const DIM_NODES =
  '[&>li]:transition-opacity [&>li]:duration-100 [&>li[data-dimmed]]:opacity-40'
const DIM_EDGES = 'transition-opacity duration-100'
const DIMMED_EDGES = 'opacity-40'

// An edge as drawn: its key (`edgeKey`), shape and whether its blocker is
// finished (`isEdgeCleared`)
type DrawnEdge = { key: string; shape: EdgeShape; cleared: boolean }

// The edges, under the nodes: each a rounded orthogonal gray line, with an
// arrowhead pointing from the blocker to the blocked task, the line solid
// when its blocker is finished and dashed when it isn't, the arrowhead
// solid either way. Decoration only (hidden from screen readers). Scaled
// with the drawing, but a line is never thinner than a screen pixel and its
// dashes never shorter than a few (`edgeDashes`), so the edges stay visible,
// and dashed, when zoomed far out.
//
// Hovering lights what's hovered and dims everything else
// (`graphHover.ts`): over a line (within `EDGE_HIT_WIDTH` screen pixels of
// it: an invisible wider stroke over each line, drawn in the same order,
// so where two overlap the one drawn on top wins, and never dashed, so a
// dashed line's gaps react too), the line and the two cards at its ends;
// over a card (placeholders too), the card, its lines and the cards at
// their other ends. Cards are drawn over the lines, so on both, it's the
// card. The lit lines are drawn again on top of the
// others, so they can be followed along their whole route. The hover is
// this component's own state: hovering re-renders only the edges (the
// lines themselves are memoized, so only the dimming changes), never the
// cards, the layout or other panes. A card's hover is read from the
// pointer events reaching the list (listeners on it, so the cards and
// their clicks are untouched), and the cards are dimmed by setting
// `data-dimmed` on the list's items: both by the items' order, the nodes'
// order, like `useNodeSizes` reads them. Nothing is lit while the
// background is dragged.
function Edges({
  layout,
  nodes,
  edges,
  zoom,
  list,
  dragging,
}: {
  layout: GraphLayout
  nodes: TaskGraph['nodes']
  // Each with its route in `layout`
  edges: readonly GraphEdge[]
  zoom: number
  list: RefObject<HTMLUListElement | null>
  dragging: boolean
}) {
  const [hoveredEdge, setHoveredEdge] = useState<string | undefined>(undefined)
  const [hoveredNode, setHoveredNode] = useState<string | undefined>(undefined)
  // A drag ends the hover; it starts again when the pointer next comes
  // onto a line or a card
  if (dragging && hoveredEdge !== undefined) setHoveredEdge(undefined)
  if (dragging && hoveredNode !== undefined) setHoveredNode(undefined)
  const target = useMemo<HoverTarget | undefined>(() => {
    if (hoveredNode !== undefined) return { kind: 'node', id: hoveredNode }
    if (hoveredEdge !== undefined) return { kind: 'edge', key: hoveredEdge }
    return undefined
  }, [hoveredNode, hoveredEdge])
  const highlight = useMemo(
    () => graphHighlight({ nodes, edges }, target),
    [nodes, edges, target]
  )

  const drawn = useMemo(() => {
    const shapes: DrawnEdge[] = []
    edges.forEach((edge, index) => {
      const shape = edgeShape(layout.edges[index] ?? [])
      if (shape === undefined) return
      const cleared = isEdgeCleared(edge, nodes)
      shapes.push({ key: edgeKey(edge), shape, cleared })
    })
    return shapes
  }, [edges, layout, nodes])

  const strokeWidth = Math.max(EDGE_WIDTH, 1 / zoom)
  const dashes = edgeDashes(zoom)
  const lines = useMemo(
    () =>
      drawn.map((edge) => (
        <EdgeLine
          key={edge.key}
          edge={edge}
          strokeWidth={strokeWidth}
          dashes={dashes}
        />
      )),
    [drawn, strokeWidth, dashes]
  )
  const hitWidth = edgeHitWidth(zoom)
  const hitAreas = useMemo(
    () =>
      drawn.map(({ key, shape }) => (
        <path
          key={key}
          d={shape.line}
          fill="none"
          stroke="transparent"
          strokeWidth={hitWidth}
          strokeLinecap="round"
          pointerEvents="stroke"
          onPointerEnter={() => {
            setHoveredEdge(key)
          }}
          onPointerLeave={() => {
            setHoveredEdge((current) => (current === key ? undefined : current))
          }}
        />
      )),
    [drawn, hitWidth]
  )

  // The card under the pointer, by the pointer events reaching the list:
  // the node of the list's item they're in
  const nodeIds = useRef<readonly string[]>([])
  useLayoutEffect(() => {
    nodeIds.current = nodes.map((node) => node.id)
  }, [nodes])
  useEffect(() => {
    const element = list.current
    if (element === null) return
    const itemOf = (target: EventTarget | null) => {
      const item = target instanceof Element ? target.closest('li') : null
      return item?.parentElement === element ? item : undefined
    }
    const onOver = (event: PointerEvent) => {
      const item = itemOf(event.target)
      if (item === undefined) return
      const index = Array.from(element.children).indexOf(item)
      setHoveredNode(nodeIds.current[index])
    }
    const onOut = (event: PointerEvent) => {
      const item = itemOf(event.target)
      // Still in the same card: from one of its parts to another
      if (item === undefined || itemOf(event.relatedTarget) === item) return
      setHoveredNode(undefined)
    }
    element.addEventListener('pointerover', onOver)
    element.addEventListener('pointerout', onOut)
    return () => {
      element.removeEventListener('pointerover', onOver)
      element.removeEventListener('pointerout', onOut)
    }
  }, [list])

  useLayoutEffect(() => {
    const element = list.current
    if (element === null) return
    const items = Array.from(element.children)
    const dimmed = dimmedNodes(
      nodes.map((node) => node.id),
      highlight
    )
    items.forEach((item, index) => {
      item.toggleAttribute('data-dimmed', dimmed[index] ?? false)
    })
    return () => {
      items.forEach((item) => {
        item.removeAttribute('data-dimmed')
      })
    }
  }, [list, nodes, highlight])

  return (
    <svg
      aria-hidden="true"
      width={layout.width}
      height={layout.height}
      className="pointer-events-none absolute inset-0 overflow-visible"
    >
      <g
        className={`${DIM_EDGES} ${highlight === undefined ? '' : DIMMED_EDGES}`}
      >
        {lines}
      </g>
      {/* The lit lines again, on top of the others and not dimmed */}
      {highlight === undefined
        ? null
        : drawn
            .filter((edge) => highlight.edges.has(edge.key))
            .map((edge) => (
              <EdgeLine
                key={edge.key}
                edge={edge}
                strokeWidth={strokeWidth}
                dashes={dashes}
              />
            ))}
      <g>{hitAreas}</g>
    </svg>
  )
}

// One edge's line and arrowhead. No round line caps: on a dashed line they
// would grow every dash by the line's width, closing the gaps when zoomed
// far out.
function EdgeLine({
  edge,
  strokeWidth,
  dashes,
}: {
  edge: DrawnEdge
  strokeWidth: number
  // `stroke-dasharray` for a line whose blocker isn't finished
  dashes: string
}) {
  return (
    <g>
      <path
        d={edge.shape.line}
        fill="none"
        strokeWidth={strokeWidth}
        strokeDasharray={edge.cleared ? undefined : dashes}
        className="stroke-system-gray"
      />
      <path d={edge.shape.arrow} className="fill-system-gray" />
    </g>
  )
}

type Size = { width: number; height: number }

// Every node's size as laid out (at 100%, whatever the zoom), by id, read
// from the list's items (in the nodes' order) whenever one changes size,
// before the browser paints (`flushSync`, like the board toolbar's
// widths), so the layout never paints a frame late. The sizes come from
// the resize observer's border boxes, which the zoom's transform doesn't
// scale.
function useNodeSizes(
  list: RefObject<HTMLUListElement | null>,
  nodes: readonly GraphNode[]
): ReadonlyMap<string, Size> {
  const [sizes, setSizes] = useState<ReadonlyMap<string, Size>>(() => new Map())
  // Each item's latest size, kept across observers (a node added makes a
  // new one)
  const known = useRef(new WeakMap<Element, Size>())
  const ids = nodes.map((node) => node.id).join('\n')
  useLayoutEffect(() => {
    const element = list.current
    if (element === null) return
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const box = entry.borderBoxSize[0]
        if (box === undefined) continue
        known.current.set(entry.target, {
          width: box.inlineSize,
          height: box.blockSize,
        })
      }
      const next = new Map<string, Size>()
      Array.from(element.children).forEach((child, index) => {
        const id = nodes[index]?.id
        const size = known.current.get(child)
        if (id === undefined || size === undefined) return
        next.set(id, size)
      })
      // eslint-disable-next-line @eslint-react/dom/no-flush-sync
      flushSync(() => {
        setSizes((current) => (sameSizes(current, next) ? current : next))
      })
    })
    Array.from(element.children).forEach((child) => {
      observer.observe(child)
    })
    return () => {
      observer.disconnect()
    }
    // The nodes' ids: a node added or removed is observed, or no longer
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, ids])
  return sizes
}

function sameSizes(
  a: ReadonlyMap<string, Size>,
  b: ReadonlyMap<string, Size>
): boolean {
  if (a.size !== b.size) return false
  for (const [id, size] of b) {
    const other = a.get(id)
    if (other?.width !== size.width || other.height !== size.height) {
      return false
    }
  }
  return true
}

// The canvas's visible size (without scrollbars), read whenever it
// changes, before the browser paints (`flushSync`), so the room around
// the drawing and the pan follow a resize in the same frame. `undefined`
// until the first reading.
function useViewSize(
  scroller: RefObject<HTMLDivElement | null>
): Size | undefined {
  const [size, setSize] = useState<Size | undefined>(undefined)
  useLayoutEffect(() => {
    const element = scroller.current
    if (element === null) return
    const observer = new ResizeObserver(() => {
      const next = { width: element.clientWidth, height: element.clientHeight }
      // eslint-disable-next-line @eslint-react/dom/no-flush-sync
      flushSync(() => {
        setSize((current) =>
          current?.width === next.width && current.height === next.height
            ? current
            : next
        )
      })
    })
    observer.observe(element)
    return () => {
      observer.disconnect()
    }
  }, [scroller])
  return size
}

// Keeps the view where the pane's pan and zoom say, relative to the
// root's card: the pan applied before paint when the canvas opens, when
// the layout or the zoom changes and when the pane is resized; read back
// from the scroll position as the user scrolls, and saved a moment after
// the last scroll. Zooming (a pinch, Ctrl/Cmd + wheel, or the controls it
// returns) keeps the graph's point under the pointer, or the view's
// middle, where it is (`zoomAround`), then asks `GraphView` for the zoom.
function useView({
  scroller,
  sizer,
  layout,
  rootId,
  rowsAbove,
  pan,
  onPanChange,
  zoom,
  onZoomChange,
  viewSize,
}: {
  scroller: RefObject<HTMLDivElement | null>
  sizer: RefObject<HTMLDivElement | null>
  layout: GraphLayout | undefined
  rootId: string | undefined
  // Whether the graph has rows above the root, for the start view
  rowsAbove: boolean
  pan: GraphPan | undefined
  onPanChange: (pan: GraphPan) => void
  zoom: number
  onZoomChange: (zoom: number) => void
  // The pane's size (`useViewSize`): a change re-applies the pan
  viewSize: Size | undefined
}): GraphCanvasControls & {
  zoomAt: (zoom: number, point: ViewPoint | undefined) => void
} {
  // The pan as it is now: the one the canvas opened with (or, for a new
  // root, its start view once the graph is first laid out), then each one
  // scrolled or zoomed to
  const current = useRef(pan ?? startPan(zoom, GRAPH_MARGIN))
  const starting = useRef(pan === undefined)
  const callbacks = useRef({ onPanChange, onZoomChange })
  useEffect(() => {
    callbacks.current = { onPanChange, onZoomChange }
  })
  // The root's card in the layout, the layout's size and the zoom applied
  const root = useRef<Rect | undefined>(undefined)
  const drawn = useRef<Size | undefined>(undefined)
  const scale = useRef(zoom)
  // The canvas when its scroll position was last set or read
  const seen = useRef<Seen | undefined>(undefined)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  // Made once: they only read the refs when called
  const [controls] = useState(() => {
    // Saves the pan a moment after the last change
    const savePan = () => {
      clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(() => {
        callbacks.current.onPanChange(current.current)
      }, PAN_SAVE_DELAY)
    }
    // Zooms to `next` around `point` (`undefined`: the view's middle).
    // From the pan as shown (the scroll position as far as it went, e.g.
    // against the edge of the room), so the point is the one on screen;
    // but from the pan as kept when they differ only by the scroll
    // position's rounding, which would otherwise add up over the many
    // steps of a pinch.
    const zoomAt = (next: number, point: ViewPoint | undefined) => {
      const element = scroller.current
      const from = scale.current
      const to = clampZoom(next)
      if (element === null || to === from) return
      const read = readPan(element, sizer.current, root.current, from)
      const kept = current.current
      const shown =
        read === undefined ||
        (Math.abs(read.x - kept.x) * from <= 1 &&
          Math.abs(read.y - kept.y) * from <= 1)
          ? kept
          : read
      current.current = zoomAround(
        shown,
        from,
        to,
        point ?? { x: 0, y: element.clientHeight / 2 }
      )
      savePan()
      callbacks.current.onZoomChange(to)
    }
    const fit = () => {
      const element = scroller.current
      if (
        element === null ||
        root.current === undefined ||
        drawn.current === undefined
      ) {
        return
      }
      const fitted = fitView(
        drawn.current,
        root.current,
        { width: element.clientWidth, height: element.clientHeight },
        GRAPH_MARGIN
      )
      current.current = fitted.pan
      savePan()
      if (fitted.zoom === scale.current) {
        seen.current = applyPan(
          element,
          sizer.current,
          root.current,
          scale.current,
          current.current
        )
      } else {
        callbacks.current.onZoomChange(fitted.zoom)
      }
    }
    return {
      savePan,
      zoomAt,
      zoomTo: (next: number) => {
        zoomAt(next, undefined)
      },
      fit,
      pan: () => (starting.current ? undefined : current.current),
    }
  })

  useLayoutEffect(() => {
    root.current = rootId === undefined ? undefined : layout?.nodes.get(rootId)
    drawn.current =
      layout === undefined
        ? undefined
        : { width: layout.width, height: layout.height }
    scale.current = zoom
    // A new root's first layout: where its view starts, kept from then on
    if (
      starting.current &&
      root.current !== undefined &&
      scroller.current !== null
    ) {
      starting.current = false
      current.current = startView(
        rowsAbove,
        root.current.height,
        scroller.current.clientHeight,
        zoom,
        GRAPH_MARGIN
      )
      controls.savePan()
    }
    seen.current = applyPan(
      scroller.current,
      sizer.current,
      root.current,
      zoom,
      current.current
    )
    // A change of the pane's size (and so of the room around the drawing)
    // keeps the root where it was in the view
  }, [scroller, sizer, layout, rootId, rowsAbove, zoom, viewSize, controls])

  useLayoutEffect(() => {
    const element = scroller.current
    if (element === null) return
    const apply = () => {
      seen.current = applyPan(
        element,
        sizer.current,
        root.current,
        scale.current,
        current.current
      )
    }
    const onScroll = () => {
      // The browser scrolled it, keeping it in range as the pane or the
      // drawing changed size: the pan stays, applied to the new size
      if (seen.current !== undefined && seen.current.size !== sizeOf(element)) {
        apply()
        return
      }
      // Where the pan put it (as far as it goes), or no change
      if (
        seen.current?.left === element.scrollLeft &&
        seen.current.top === element.scrollTop
      ) {
        return
      }
      const scrolled = readPan(
        element,
        sizer.current,
        root.current,
        scale.current
      )
      if (scrolled === undefined) return
      // Scrolled by the user: the new pan, saved after the last scroll
      seen.current = see(element)
      current.current = scrolled
      controls.savePan()
    }
    // A pinch on a trackpad comes as wheel events with Ctrl held, like
    // Ctrl/Cmd + a mouse wheel: they zoom the canvas (not the page)
    // around the pointer, once per frame however many arrive. Any other
    // wheel event scrolls as usual.
    let factor = 1
    let point: ViewPoint = { x: 0, y: 0 }
    let frame: number | undefined
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      const box = element.getBoundingClientRect()
      factor *= wheelZoomFactor(event.deltaY, event.deltaMode)
      point = {
        x: event.clientX - box.left - element.clientWidth / 2,
        y: event.clientY - box.top,
      }
      if (frame !== undefined) return
      frame = requestAnimationFrame(() => {
        frame = undefined
        const next = scale.current * factor
        factor = 1
        // Drawn in this frame, not the next
        // eslint-disable-next-line @eslint-react/dom/no-flush-sync
        flushSync(() => {
          controls.zoomAt(next, point)
        })
      })
    }
    element.addEventListener('scroll', onScroll, { passive: true })
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      element.removeEventListener('scroll', onScroll)
      element.removeEventListener('wheel', onWheel)
      if (frame !== undefined) cancelAnimationFrame(frame)
      clearTimeout(saveTimer.current)
    }
  }, [scroller, sizer, controls])

  return controls
}

// The canvas's size and its content's, and its scroll position: a scroll
// with the same sizes is the user's, a scroll with other sizes the
// browser's (keeping the position in range after a resize)
type Seen = { size: string; left: number; top: number }

function sizeOf(element: HTMLElement): string {
  return [
    element.clientWidth,
    element.clientHeight,
    element.scrollWidth,
    element.scrollHeight,
  ].join(' ')
}

function see(element: HTMLElement): Seen {
  return {
    size: sizeOf(element),
    left: element.scrollLeft,
    top: element.scrollTop,
  }
}

// Where the root's card is in the scroller's content, at `zoom`: the
// middle of its top edge
function anchorOf(
  scroller: HTMLElement | null,
  sizer: HTMLElement | null,
  root: Rect | undefined,
  zoom: number
): { x: number; y: number } | undefined {
  if (scroller === null || sizer === null || root === undefined) {
    return undefined
  }
  const box = scroller.getBoundingClientRect()
  const drawn = sizer.getBoundingClientRect()
  return {
    x:
      drawn.left -
      box.left +
      scroller.scrollLeft +
      (root.x + root.width / 2) * zoom,
    y: drawn.top - box.top + scroller.scrollTop + root.y * zoom,
  }
}

// The pan the canvas shows now, from its scroll position
function readPan(
  scroller: HTMLElement,
  sizer: HTMLElement | null,
  root: Rect | undefined,
  zoom: number
): GraphPan | undefined {
  const point = anchorOf(scroller, sizer, root, zoom)
  if (point === undefined) return undefined
  return {
    x: (scroller.scrollLeft + scroller.clientWidth / 2 - point.x) / zoom,
    y: (scroller.scrollTop - point.y) / zoom,
  }
}

// Scrolls the canvas to `pan` at `zoom`, as far as it goes, and gives
// what it's like then (`undefined` when there's nothing to scroll to yet)
function applyPan(
  scroller: HTMLElement | null,
  sizer: HTMLElement | null,
  root: Rect | undefined,
  zoom: number,
  pan: GraphPan
): Seen | undefined {
  const point = anchorOf(scroller, sizer, root, zoom)
  if (scroller === null || point === undefined) return undefined
  scroller.scrollLeft = point.x + pan.x * zoom - scroller.clientWidth / 2
  scroller.scrollTop = point.y + pan.y * zoom
  return see(scroller)
}

// Where a drag of the canvas's background started: the pointer and the
// scroll position
type DragStart = { x: number; y: number; left: number; top: number }

// Dragging the background pans the canvas, by scrolling it with the
// pointer. The drag starts in the canvas's `pointerdown` (it captures the
// pointer) and ends when the pointer is released or lost.
function useDragToPan(
  scroller: RefObject<HTMLDivElement | null>
): [DragStart | undefined, (start: DragStart | undefined) => void] {
  const [dragging, setDragging] = useState<DragStart | undefined>(undefined)
  useEffect(() => {
    const element = scroller.current
    if (element === null || dragging === undefined) return
    const onMove = (event: globalThis.PointerEvent) => {
      element.scrollLeft = dragging.left - (event.clientX - dragging.x)
      element.scrollTop = dragging.top - (event.clientY - dragging.y)
    }
    const onEnd = () => {
      setDragging(undefined)
    }
    element.addEventListener('pointermove', onMove)
    element.addEventListener('pointerup', onEnd)
    element.addEventListener('lostpointercapture', onEnd)
    return () => {
      element.removeEventListener('pointermove', onMove)
      element.removeEventListener('pointerup', onEnd)
      element.removeEventListener('lostpointercapture', onEnd)
    }
  }, [scroller, dragging])
  return [dragging, setDragging]
}
