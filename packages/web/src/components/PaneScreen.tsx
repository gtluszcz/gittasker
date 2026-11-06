import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type {
  ComponentType,
  KeyboardEvent,
  ReactNode,
  PointerEvent,
  RefObject,
} from 'react'
import { flushSync } from 'react-dom'
import { DropdownMenu } from '@monorepo/web/src/components/DropdownMenu'
import type { DropdownItem } from '@monorepo/web/src/components/DropdownMenu'
import { Chevron } from '@monorepo/web/src/components/icons/Chevron'
import { RectangleSplit1x2 } from '@monorepo/web/src/components/icons/RectangleSplit1x2'
import { RectangleSplit2x1 } from '@monorepo/web/src/components/icons/RectangleSplit2x1'
import { Xmark } from '@monorepo/web/src/components/icons/Xmark'
import { CONTROL_ICON, CONTROL_SQUARE } from '@monorepo/web/src/controls'
import {
  PANE_SIZES,
  PaneToolbarSlotContext,
  usePaneScreen,
} from '@monorepo/web/src/paneScreen'
import {
  canSplit,
  closePane,
  layoutPanes,
  nudgeRatio,
  paneLeaves,
  ratioAt,
  resizeSplit,
  splitPane,
  updatePane,
} from '@monorepo/web/src/paneTree'
import type {
  DividerLayout,
  PaneLeaf,
  Rect,
  SplitDirection,
} from '@monorepo/web/src/paneTree'
import {
  PANE_VIEW_IDS,
  PANE_VIEWS,
  showsView,
  switchView,
} from '@monorepo/web/src/paneViews'
import type {
  PaneContent,
  PaneViewId,
  PaneViewProps,
} from '@monorepo/web/src/paneViews'

type Size = { width: number; height: number }

// The project page's screen of panes, like Blender's editor areas
// (`paneScreen.ts`, `paneTree.ts`): it fills the space it's given, and
// every pane shows a view picked in its header, which also has the pane's
// split and close buttons; the dividers between panes can be dragged, or
// moved from the keyboard. The panes and dividers are laid out by
// `layoutPanes` for the screen's measured size, all as siblings in one
// list (keyed by id, in reading order, which is also the tab order), so
// splitting or closing a pane never remounts another: they keep their
// scroll position, focus and open menus.
export function PaneScreen() {
  const { screen, setScreen } = usePaneScreen()
  const element = useRef<HTMLDivElement>(null)
  const idPrefix = useId()
  const paneElementId = useCallback(
    (paneId: string) => `${idPrefix}pane-${paneId}`,
    [idPrefix]
  )

  // Measured when it's first laid out, then on every resize. The observer
  // reports before the browser paints, and the new layout is rendered
  // right away (`flushSync`), so the panes never lag behind the window.
  const [size, setSize] = useState<Size | undefined>(undefined)
  useLayoutEffect(() => {
    const current = element.current
    if (current === null) return
    const measure = () => {
      const width = current.clientWidth
      const height = current.clientHeight
      // Otherwise React renders after the paint, and every frame of a
      // window resize shows the panes at the previous size
      // eslint-disable-next-line @eslint-react/dom/no-flush-sync
      flushSync(() => {
        setSize((size) =>
          size?.width === width && size.height === height
            ? size
            : { width, height }
        )
      })
    }
    const observer = new ResizeObserver(measure)
    observer.observe(current)
    return () => {
      observer.disconnect()
    }
  }, [])
  const layout = useMemo(
    () =>
      size === undefined
        ? undefined
        : layoutPanes(screen, { x: 0, y: 0, ...size }, PANE_SIZES),
    [screen, size]
  )

  // A divider being dragged: a cover over the screen keeps its cursor and
  // keeps the panes from reacting to the pointer meanwhile
  const [dragging, setDragging] = useState<SplitDirection | undefined>(
    undefined
  )

  // After a close, the focus goes to the pane that took the space (the
  // close button is gone). `request` counts closes, so each one asks again.
  const [focus, setFocus] = useState<
    { paneId: string; request: number } | undefined
  >(undefined)
  useEffect(() => {
    if (focus === undefined) return
    document
      .getElementById(paneElementId(focus.paneId))
      ?.querySelector('button')
      ?.focus()
  }, [focus, paneElementId])

  const onSplit = useCallback(
    (paneId: string, direction: SplitDirection) => {
      setScreen((screen) => splitPane(screen, paneId, direction).tree)
    },
    [setScreen]
  )
  const onClose = (paneId: string) => {
    const { tree, heir } = closePane(screen, paneId)
    setScreen(tree)
    if (heir !== undefined) {
      setFocus((current) => ({
        paneId: heir,
        request: (current?.request ?? 0) + 1,
      }))
    }
  }
  const onResize = useCallback(
    (splitId: string, ratio: number) => {
      setScreen((screen) => resizeSplit(screen, splitId, ratio))
    },
    [setScreen]
  )

  const leaves = paneLeaves(screen)
  const leafById = new Map(leaves.map((leaf) => [leaf.id, leaf] as const))
  const items: ReactNode[] = []
  if (layout !== undefined) {
    // In reading order, a divider after the last pane of its first side
    const dividerAfter = new Map(
      layout.dividers.map(
        (divider) => [divider.firstPanes.at(-1), divider] as const
      )
    )
    layout.panes.forEach((pane, index) => {
      const leaf = leafById.get(pane.id)
      if (leaf === undefined) return
      items.push(
        <Pane
          key={`pane-${pane.id}`}
          elementId={paneElementId(pane.id)}
          leaf={leaf}
          rect={pane.rect}
          number={index + 1}
          count={layout.panes.length}
          onSplit={onSplit}
          onClose={onClose}
        />
      )
      const divider = dividerAfter.get(pane.id)
      if (divider !== undefined) {
        items.push(
          <Divider
            key={`divider-${divider.splitId}`}
            divider={divider}
            screen={element}
            controls={divider.firstPanes.map(paneElementId).join(' ')}
            onResize={onResize}
            onDragChange={setDragging}
          />
        )
      }
    })
  }

  return (
    <div ref={element} className="relative min-h-0 flex-1">
      {items}
      {dragging !== undefined && (
        <div
          className={`absolute inset-0 z-30 ${dragging === 'row' ? 'cursor-col-resize' : 'cursor-row-resize'}`}
        />
      )}
    </div>
  )
}

// One pane, the frame every view plugs into (the user's decision): the
// pane's header, the same for every view (the view picker on the left;
// split side by side, split stacked and close on the right), then the
// view's own controls on the line below (what the view renders with
// `PaneToolbar`; the row is left out for a view with none), then the view's
// content, filling the rest. No lines inside a pane (the user's decision):
// the only gray lines are the pane edges, the dividers and the top bar's.
function Pane({
  elementId,
  leaf,
  rect,
  number,
  count,
  onSplit,
  onClose,
}: {
  elementId: string
  leaf: PaneLeaf<PaneContent>
  rect: Rect
  // Its place in reading order, and how many panes there are
  number: number
  count: number
  onSplit: (paneId: string, direction: SplitDirection) => void
  onClose: (paneId: string) => void
}) {
  const { setScreen } = usePaneScreen()
  const [toolbarSlot, setToolbarSlot] = useState<HTMLElement | null>(null)
  const content = leaf.pane
  const paneId = leaf.id
  const viewId = content.view
  const view = PANE_VIEWS[viewId]
  // The view's own state, changed only while the pane still shows it
  const setState = useCallback(
    (change: (state: unknown) => unknown) => {
      setScreen((screen) =>
        updatePane(screen, paneId, (pane) => {
          if (!showsView(pane, viewId)) return pane
          const state = change(pane.state)
          return state === pane.state
            ? pane
            : ({ ...pane, state } as PaneContent)
        })
      )
    },
    [setScreen, paneId, viewId]
  )
  const setView = (id: PaneViewId) => {
    setScreen((screen) =>
      updatePane(screen, paneId, (pane) => switchView(pane, id))
    )
  }
  // Each view's component takes its own state; the pane hands it the
  // state it keeps for that view
  const View = view.Component as ComponentType<PaneViewProps<unknown>>

  return (
    <section
      id={elementId}
      aria-label={`${view.name}, pane ${String(number)} of ${String(count)}`}
      style={{
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
      }}
      className="absolute flex flex-col"
    >
      <header className="flex shrink-0 items-center gap-2 p-1">
        <ViewPicker view={viewId} onChange={setView} />
        <div className="ml-auto flex items-center gap-0.5">
          <PaneButton
            label="Split side by side"
            disabledTitle="No room to split side by side"
            disabled={!canSplit(rect, 'row', PANE_SIZES)}
            onClick={() => {
              onSplit(paneId, 'row')
            }}
          >
            <RectangleSplit2x1 className={CONTROL_ICON} />
          </PaneButton>
          <PaneButton
            label="Split stacked"
            disabledTitle="No room to split stacked"
            disabled={!canSplit(rect, 'column', PANE_SIZES)}
            onClick={() => {
              onSplit(paneId, 'column')
            }}
          >
            <RectangleSplit1x2 className={CONTROL_ICON} />
          </PaneButton>
          <PaneButton
            label="Close pane"
            disabledTitle="The last pane can't be closed"
            disabled={count === 1}
            onClick={() => {
              onClose(paneId)
            }}
          >
            <Xmark className={CONTROL_ICON} />
          </PaneButton>
        </div>
      </header>
      {/* The view's controls row */}
      <div ref={setToolbarSlot} className="shrink-0 px-1 pb-1 empty:hidden" />
      {/* The view scrolls its own content */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <PaneToolbarSlotContext value={toolbarSlot}>
          {/* Keyed by view: another view starts afresh */}
          <View key={viewId} state={content.state} setState={setState} />
        </PaneToolbarSlotContext>
      </div>
    </section>
  )
}

const viewItems = PANE_VIEW_IDS.map(
  (id): DropdownItem<PaneViewId> => ({ value: id, label: PANE_VIEWS[id].name })
)

// The view picker, at the start of a pane's header: a menu of every view
// (`PANE_VIEWS`), the pane's checked
function ViewPicker({
  view,
  onChange,
}: {
  view: PaneViewId
  onChange: (view: PaneViewId) => void
}) {
  const name = PANE_VIEWS[view].name
  return (
    <DropdownMenu
      label="View"
      trigger={
        <>
          <span className="font-medium">{name}</span>
          <Chevron direction="down" className="size-3 text-label-secondary" />
        </>
      }
      triggerLabel={`View: ${name}`}
      items={viewItems}
      selection={{ mode: 'one', value: view, onChange }}
      align="start"
    />
  )
}

// An icon button of a pane's header. A disabled one says why on hover.
function PaneButton({
  label,
  disabledTitle,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabledTitle: string
  disabled: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={disabled ? disabledTitle : label}
      disabled={disabled}
      onClick={onClick}
      className={`flex ${CONTROL_SQUARE} items-center justify-center rounded-md text-label-secondary hover:bg-fill-tertiary hover:text-label focus-visible:outline-2 focus-visible:outline-system-blue disabled:text-label-tertiary disabled:hover:bg-transparent`}
    >
      {children}
    </button>
  )
}

// How far an arrow key moves a divider, in pixels (four times as far with
// Shift)
const KEYBOARD_STEP = 16

// The thin line between two panes, which can be dragged to resize them.
// Its grip reaches a few pixels into the panes on both sides (over them),
// so it's easy to catch. From the keyboard (the window splitter pattern):
// it's focusable, the arrow keys along its split move it, Home and End
// move it as far as it goes. Screen readers hear it as a separator whose
// value is the first side's share of the space, in percent.
function Divider({
  divider,
  screen,
  controls,
  onResize,
  onDragChange,
}: {
  divider: DividerLayout
  // The screen, whose position the pointer is measured from
  screen: RefObject<HTMLDivElement | null>
  // The ids of the elements of the panes on its first side
  controls: string
  onResize: (splitId: string, ratio: number) => void
  onDragChange: (dragging: SplitDirection | undefined) => void
}) {
  const sideBySide = divider.direction === 'row'
  const [dragging, setDragging] = useState(false)
  const { rect } = divider

  const move = (ratio: number) => {
    onResize(divider.splitId, ratio)
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    const box = screen.current?.getBoundingClientRect()
    if (box === undefined) return
    const position = sideBySide
      ? event.clientX - box.left
      : event.clientY - box.top
    move(ratioAt(divider, position, PANE_SIZES))
  }
  const endDrag = () => {
    setDragging(false)
    onDragChange(undefined)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? KEYBOARD_STEP * 4 : KEYBOARD_STEP
    const back = sideBySide ? 'ArrowLeft' : 'ArrowUp'
    const forward = sideBySide ? 'ArrowRight' : 'ArrowDown'
    let ratio: number
    switch (event.key) {
      case back:
        ratio = nudgeRatio(divider, -step)
        break
      case forward:
        ratio = nudgeRatio(divider, step)
        break
      case 'Home':
        ratio = divider.minRatio
        break
      case 'End':
        ratio = divider.maxRatio
        break
      default:
        return
    }
    event.preventDefault()
    move(ratio)
  }

  return (
    <div
      role="separator"
      aria-orientation={sideBySide ? 'vertical' : 'horizontal'}
      aria-label="Resize panes"
      aria-controls={controls}
      aria-valuenow={Math.round(divider.ratio * 100)}
      aria-valuemin={Math.round(divider.minRatio * 100)}
      aria-valuemax={Math.round(divider.maxRatio * 100)}
      tabIndex={0}
      data-dragging={dragging ? '' : undefined}
      style={{
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
      }}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        // No text selection while dragging
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        setDragging(true)
        onDragChange(divider.direction)
      }}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onLostPointerCapture={endDrag}
      onKeyDown={onKeyDown}
      className={`group absolute z-10 touch-none bg-separator outline-none ${sideBySide ? 'cursor-col-resize' : 'cursor-row-resize'}`}
    >
      {/* The grip: 4px into the panes on each side */}
      <div
        className={`absolute ${sideBySide ? '-inset-x-1 inset-y-0' : '-inset-y-1 inset-x-0'}`}
      />
      {/* A wider line over it, shown while the divider is hovered (after
          a moment, so passing over it doesn't flash), dragged or focused
          from the keyboard */}
      <div
        className={`pointer-events-none absolute bg-system-blue opacity-0 transition-opacity group-hover:opacity-100 group-hover:delay-150 group-focus-visible:opacity-100 group-focus-visible:delay-0 group-data-dragging:opacity-100 group-data-dragging:delay-0 ${sideBySide ? 'inset-y-0 left-1/2 w-[3px] -translate-x-1/2' : 'inset-x-0 top-1/2 h-[3px] -translate-y-1/2'}`}
      />
    </div>
  )
}
