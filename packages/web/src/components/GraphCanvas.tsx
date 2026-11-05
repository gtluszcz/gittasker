import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { flushSync } from 'react-dom'
import { TaskCard } from '@monorepo/web/src/components/TaskCard'
import { edgeShape } from '@monorepo/web/src/edgePath'
import { layoutGraph } from '@monorepo/web/src/graphLayout'
import type { GraphLayout, Rect } from '@monorepo/web/src/graphLayout'
import { GRAPH_MARGIN } from '@monorepo/web/src/graphPane'
import type { GraphPan } from '@monorepo/web/src/graphPane'
import type {
  GraphEdge,
  GraphNode,
  LinkKind,
  TaskGraph,
} from '@monorepo/web/src/taskGraph'

// A task node's width: a board column's (16rem), so a node is a board card
// as the narrowest column draws it
const NODE_WIDTH = 256

// How long the pan waits after the last scroll before it's saved in the
// pane's state (saving re-renders the pane screen, so not on every frame)
const PAN_SAVE_DELAY = 200

// Each kind of link's colour (the user's decision): red for `blockedBy`,
// gray for `related`, as a stroke and a fill
const EDGE_COLORS: Readonly<
  Record<LinkKind, { stroke: string; fill: string }>
> = {
  blockedBy: { stroke: 'stroke-system-red', fill: 'fill-system-red' },
  related: { stroke: 'stroke-system-gray', fill: 'fill-system-gray' },
}

// Drawn first, so under the others where they meet: gray under red
const EDGE_ORDER: readonly LinkKind[] = ['related', 'blockedBy']

// The Graph's canvas: the nodes where `layoutGraph` puts them, the edges
// under them, in a scroller that pans in every direction, by scrolling
// (trackpad or mouse wheel) or by dragging the background. The nodes are
// drawn first, unplaced and hidden, to measure them; the layout follows
// from their sizes before anything is painted, and again whenever one
// changes size (a title edited, the eye button's choice). The pan
// (`GraphPan`, relative to the root's card) is the pane's: applied when
// the canvas opens, when the graph's layout changes and when the pane is
// resized, so the root stays where it was in the view; saved after the
// view is scrolled.
export function GraphCanvas({
  ref,
  graph,
  pan,
  onPanChange,
  onOpenTask,
}: {
  // The scroller, where the dialog looks for the node to focus
  ref: RefObject<HTMLDivElement | null>
  graph: TaskGraph
  // The pan the canvas opens with
  pan: GraphPan
  onPanChange: (pan: GraphPan) => void
  onOpenTask: (taskId: string) => void
}) {
  const scroller = ref
  const drawing = useRef<HTMLDivElement>(null)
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

  usePan({ scroller, drawing, layout, rootId, pan, onPanChange })
  const [dragging, setDragging] = useDragToPan(scroller)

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
      {/* The drawing with a margin around it, centred when it's narrower
          than the pane */}
      <div
        style={{ padding: GRAPH_MARGIN }}
        className="flex min-h-full w-max min-w-full items-start justify-center"
      >
        <div
          ref={drawing}
          style={{ width: layout?.width ?? 0, height: layout?.height ?? 0 }}
          className="relative shrink-0"
        >
          {layout !== undefined && (
            <Edges layout={layout} edges={graph.edges} />
          )}
          {/* In the traversal's order, layer by layer. Before the layout,
              unplaced and hidden, to be measured */}
          <ul
            ref={list}
            aria-label="Tasks in the graph"
            className="[&>li]:cursor-default"
          >
            {graph.nodes.map((node) => {
              const rect = layout?.nodes.get(node.id)
              const style = nodeStyle(rect, node.kind === 'task')
              return node.kind === 'task' ? (
                <TaskCard
                  key={node.id}
                  task={node.task}
                  onOpen={onOpenTask}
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

// The edges, under the nodes: each a rounded orthogonal line with an
// arrowhead at the listed task, red for `blockedBy` and gray for
// `related`. Decoration only (hidden from screen readers).
function Edges({
  layout,
  edges,
}: {
  layout: GraphLayout
  edges: readonly GraphEdge[]
}) {
  const shapes = edges.map((edge, index) => ({
    edge,
    shape: edgeShape(layout.edges[index] ?? []),
  }))
  return (
    <svg
      aria-hidden="true"
      width={layout.width}
      height={layout.height}
      className="pointer-events-none absolute inset-0 overflow-visible"
    >
      {EDGE_ORDER.map((kind) =>
        shapes
          .filter(({ edge }) => edge.kind === kind)
          .map(({ edge, shape }) =>
            shape === undefined ? null : (
              <g key={`${edge.from}>${edge.to}`}>
                <path
                  d={shape.line}
                  fill="none"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  className={EDGE_COLORS[kind].stroke}
                />
                <path d={shape.arrow} className={EDGE_COLORS[kind].fill} />
              </g>
            )
          )
      )}
    </svg>
  )
}

// Every node's size as drawn, by id, read from the list's items (in the
// nodes' order) whenever one changes size, before the browser paints
// (`flushSync`, like the board toolbar's widths), so the layout never
// paints a frame late
function useNodeSizes(
  list: RefObject<HTMLUListElement | null>,
  nodes: readonly GraphNode[]
): ReadonlyMap<string, { width: number; height: number }> {
  const [sizes, setSizes] = useState<
    ReadonlyMap<string, { width: number; height: number }>
  >(() => new Map())
  const ids = nodes.map((node) => node.id).join('\n')
  useLayoutEffect(() => {
    const element = list.current
    if (element === null) return
    const read = () => {
      const next = new Map<string, { width: number; height: number }>()
      Array.from(element.children).forEach((child, index) => {
        const id = nodes[index]?.id
        if (id === undefined) return
        const rect = child.getBoundingClientRect()
        next.set(id, { width: rect.width, height: rect.height })
      })
      // eslint-disable-next-line @eslint-react/dom/no-flush-sync
      flushSync(() => {
        setSizes((current) => (sameSizes(current, next) ? current : next))
      })
    }
    const observer = new ResizeObserver(read)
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
  a: ReadonlyMap<string, { width: number; height: number }>,
  b: ReadonlyMap<string, { width: number; height: number }>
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

// Keeps the view where the pane's pan says, relative to the root's card:
// applied before paint when the canvas opens, when the layout changes and
// when the pane is resized; read back from the scroll position as the
// user scrolls, and saved a moment after the last scroll
function usePan({
  scroller,
  drawing,
  layout,
  rootId,
  pan,
  onPanChange,
}: {
  scroller: RefObject<HTMLDivElement | null>
  drawing: RefObject<HTMLDivElement | null>
  layout: GraphLayout | undefined
  rootId: string | undefined
  pan: GraphPan
  onPanChange: (pan: GraphPan) => void
}) {
  // The pan as it is now: the one the canvas opened with, then each one
  // scrolled to
  const current = useRef(pan)
  const save = useRef(onPanChange)
  useEffect(() => {
    save.current = onPanChange
  })
  // The root's card in the layout
  const root = useRef<Rect | undefined>(undefined)
  // The canvas when its scroll position was last set or read
  const seen = useRef<Seen | undefined>(undefined)

  useLayoutEffect(() => {
    root.current = rootId === undefined ? undefined : layout?.nodes.get(rootId)
    seen.current = applyPan(
      scroller.current,
      drawing.current,
      root.current,
      current.current
    )
  }, [scroller, drawing, layout, rootId])

  useLayoutEffect(() => {
    const element = scroller.current
    if (element === null) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const apply = () => {
      seen.current = applyPan(
        element,
        drawing.current,
        root.current,
        current.current
      )
    }
    // A change of the pane's size keeps the root where it was in the view
    const resize = new ResizeObserver(apply)
    resize.observe(element)
    const onScroll = () => {
      // The browser scrolled it, keeping it in range as the pane or the
      // drawing changed size: the pan stays, applied to the new size
      // (whichever comes first, this or the resize observer)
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
      const point = anchorOf(element, drawing.current, root.current)
      if (point === undefined) return
      // Scrolled by the user: the new pan, saved after the last scroll
      seen.current = see(element)
      current.current = {
        x: element.scrollLeft + element.clientWidth / 2 - point.x,
        y: element.scrollTop - point.y,
      }
      clearTimeout(timer)
      timer = setTimeout(() => {
        save.current(current.current)
      }, PAN_SAVE_DELAY)
    }
    element.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      resize.disconnect()
      element.removeEventListener('scroll', onScroll)
      clearTimeout(timer)
    }
  }, [scroller, drawing])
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

// Where the root's card is in the scroller's content: the middle of its
// top edge
function anchorOf(
  scroller: HTMLElement | null,
  drawing: HTMLElement | null,
  root: Rect | undefined
): { x: number; y: number } | undefined {
  if (scroller === null || drawing === null || root === undefined) {
    return undefined
  }
  const box = scroller.getBoundingClientRect()
  const drawn = drawing.getBoundingClientRect()
  return {
    x: drawn.left - box.left + scroller.scrollLeft + root.x + root.width / 2,
    y: drawn.top - box.top + scroller.scrollTop + root.y,
  }
}

// Scrolls the canvas to `pan`, as far as it goes, and gives what it's
// like then (`undefined` when there's nothing to scroll to yet)
function applyPan(
  scroller: HTMLElement | null,
  drawing: HTMLElement | null,
  root: Rect | undefined,
  pan: GraphPan
): Seen | undefined {
  const point = anchorOf(scroller, drawing, root)
  if (scroller === null || point === undefined) return undefined
  scroller.scrollLeft = point.x + pan.x - scroller.clientWidth / 2
  scroller.scrollTop = point.y + pan.y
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
