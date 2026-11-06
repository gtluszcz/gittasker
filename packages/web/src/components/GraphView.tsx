import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { BlockerLookup } from '@monorepo/web/src/blockers'
import { CardSubtitleContext } from '@monorepo/web/src/boardLayout'
import type { CardSubtitleState } from '@monorepo/web/src/boardLayout'
import { CycleWarning } from '@monorepo/web/src/components/CycleWarning'
import { GraphCanvas } from '@monorepo/web/src/components/GraphCanvas'
import type { GraphCanvasControls } from '@monorepo/web/src/components/GraphCanvas'
import { PaneToolbar } from '@monorepo/web/src/components/PaneToolbar'
import { GraphToolbar } from '@monorepo/web/src/components/GraphToolbar'
import { taskCard } from '@monorepo/web/src/components/TaskCard'
import { TaskDialog } from '@monorepo/web/src/components/TaskDialog'
import type { ZoomAction } from '@monorepo/web/src/components/ZoomControl'
import { goBack, goForward, pushRoot } from '@monorepo/web/src/graphHistory'
import type { GraphHistoryEntry } from '@monorepo/web/src/graphHistory'
import { graphRules } from '@monorepo/web/src/graphBlockers'
import type { BlockerDepths } from '@monorepo/web/src/graphBlockers'
import type { GraphPan, GraphPaneState } from '@monorepo/web/src/graphPane'
import { clampZoom, zoomStep } from '@monorepo/web/src/graphZoom'
import { useBeforeSave } from '@monorepo/web/src/paneScreen'
import type { PaneViewProps } from '@monorepo/web/src/paneViews'
import {
  selectBoardTasks,
  selectUnblockedTasks,
} from '@monorepo/web/src/projectSelectors'
import { gestureRoot } from '@monorepo/web/src/rootGesture'
import { noGraphReason, traverseGraph } from '@monorepo/web/src/taskGraph'
import type { NoGraphReason } from '@monorepo/web/src/taskGraph'
import { useProject, useProjectSelector } from '@monorepo/web/src/useProject'

// How long the zoom waits after its last change before it's saved in the
// pane's state, like the canvas's pan
const ZOOM_SAVE_DELAY = 200

// The Graph view of a pane (`paneViews.ts`): the tree of what blocks what,
// that the user works through as tasks get finished (the user's words:
// "this is supposed to feel like a tech tree in a game, that you unblock as
// you progress"). The task picked in the controls row's combobox is the
// root, on a canvas that pans, with row by row what it waits for below it
// and what waits for it above it, as far as the Blockers control sets
// (`traverseGraph` with the pane's `graphRules`, laid out by
// `layoutGraph`). Nodes are the
// board's task cards, showing what the eye button chose; a click opens
// the task dialog, Shift+click (or Shift+Enter) makes the task the root
// (`rootGesture.ts`). Back and Forward go through the pane's earlier
// roots, like a browser's (`graphHistory.ts`). The canvas zooms (`graphZoom.ts`), from a pinch,
// Ctrl/Cmd + wheel or the controls row's zoom controls. Live: the graph
// follows edits to the task files. A task of a `blockedBy` cycle on the
// graph brings a warning above the canvas (`CycleWarning`), and the cards
// of tasks that can be started now have a border (`findUnblockedTasks`), so
// the graph shows what to do next. Every setting is the pane's own
// (`GraphPaneState`); the board's filters don't apply here, and cancelled
// tasks aren't shown (`isInGraph`), though the task dialog still lists them.
export function GraphView({ state, setState }: PaneViewProps<GraphPaneState>) {
  const { project } = useProject()
  const { tasks, broken } = useProjectSelector(selectBoardTasks)
  const unblocked = useProjectSelector(selectUnblockedTasks)
  const { root, subtitle, blockers } = state
  const tasksById = useMemo(
    () => new Map(tasks.map((task) => [task.task.id, task] as const)),
    [tasks]
  )
  const unreadable = useMemo(
    () => new Set(broken.map(({ task }) => task.id)),
    [broken]
  )
  // `undefined` with no root, or a root that's gone, unreadable or
  // cancelled: the graph is empty then
  const graph = useMemo(
    () =>
      root === undefined
        ? undefined
        : traverseGraph(
            root,
            { tasks: tasksById, unreadable },
            graphRules(blockers)
          ),
    [root, tasksById, unreadable, blockers]
  )
  const cardSubtitleState = useMemo<CardSubtitleState>(
    () => ({
      subtitle,
      setSubtitle: (subtitle) => {
        setState((current) => ({ ...current, subtitle }))
      },
    }),
    [subtitle, setState]
  )
  // The zoom as it is now: kept here while it changes (a pinch sends many
  // events a second, and the pane's state re-renders the whole pane
  // screen), and saved in the pane's state a moment after the last change
  const [zoom, setZoom] = useState(state.zoom)
  useEffect(() => {
    if (zoom === state.zoom) return
    const timer = setTimeout(() => {
      setState((current) => ({ ...current, zoom }))
    }, ZOOM_SAVE_DELAY)
    return () => {
      clearTimeout(timer)
    }
  }, [zoom, state.zoom, setState])
  const canvas = useRef<HTMLDivElement>(null)
  const canvasControls = useRef<GraphCanvasControls>(null)
  // Whether the next canvas gives its root's card the focus: when the
  // focus was in the graph as the root changed (Shift+Enter on a card),
  // since that canvas, and so the focused card, is replaced. Not for a
  // root picked in the combobox or with Back and Forward, which keep the
  // focus.
  const [focusRoot, setFocusRoot] = useState(false)
  // A new root (picked, from a card, or cleared) keeps the zoom and starts
  // with it in view: near the top, or centred when there are rows above
  // it, which the canvas works out once the graph is laid out
  // (`startView`). The root it leaves goes into the history, with its pan
  // as it is now (`pushRoot`; the same root again adds nothing).
  const setRoot = useCallback(
    (root: string | undefined) => {
      const pan = canvasControls.current?.pan()
      setState((current) => ({
        ...current,
        root,
        pan: undefined,
        zoom,
        history:
          pushRoot(
            current.history,
            { root: current.root, pan: pan ?? current.pan },
            root
          ) ?? current.history,
      }))
    },
    [setState, zoom]
  )
  // Back or Forward: the root that way, with the view where it was when
  // that root was left, without a new entry; the zoom and the Blockers
  // depths stay as they are
  const go = useCallback(
    (step: typeof goBack) => {
      const pan = canvasControls.current?.pan()
      setFocusRoot(false)
      setState((current) => {
        const moved = step(current.history, {
          root: current.root,
          pan: pan ?? current.pan,
        })
        if (moved === undefined) return current
        return {
          ...current,
          root: moved.entry.root,
          pan: moved.entry.pan,
          zoom,
          history: moved.history,
        }
      })
    },
    [setState, zoom]
  )
  // Where Back and Forward go, for their names: a task's title, its id
  // when it's gone or can't be read, or no root
  const describeRoot = (entry: GraphHistoryEntry | undefined) => {
    if (entry === undefined) return undefined
    if (entry.root === undefined) return 'no root'
    return tasksById.get(entry.root)?.content.title ?? entry.root
  }
  const pickRoot = useCallback(
    (root: string | undefined) => {
      setFocusRoot(false)
      setRoot(root)
    },
    [setRoot]
  )
  // A card's Shift+click or Shift+Enter: its task becomes the root, as if
  // picked in the combobox; the root's own card changes nothing
  const makeRoot = useCallback(
    (taskId: string) => {
      const next = gestureRoot(taskId, root)
      if (next === undefined) return
      setFocusRoot(canvas.current?.contains(document.activeElement) ?? false)
      setRoot(next)
    },
    [root, setRoot]
  )
  // A change applies at once; the pan, kept relative to the root's card,
  // keeps the root where it is
  const setBlockers = useCallback(
    (blockers: BlockerDepths) => {
      setState((current) => ({ ...current, blockers }))
    },
    [setState]
  )
  const setPan = useCallback(
    (pan: GraphPan) => {
      setState((current) => ({ ...current, pan }))
    },
    [setState]
  )
  // The pan and zoom wait a moment before they reach the pane's state
  // (above, and in the canvas), so while they change nothing else renders
  // or saves. Leaving the page can't wait: they go in at once.
  useBeforeSave(() => {
    const pan = canvasControls.current?.pan() ?? state.pan
    if (pan === state.pan && zoom === state.zoom) return
    setState((current) => ({ ...current, pan, zoom }))
  })
  // The task dialog's lookups: every task, since no filter applies here
  const blockerLookup = useMemo(
    (): BlockerLookup => ({
      tasks: tasksById,
      unreadable,
      shown: new Set(tasksById.keys()),
    }),
    [tasksById, unreadable]
  )
  // The task shown in the dialog, and the node that opened it (where the
  // focus goes back to), like the board's: only ids, the task read live
  const [openTask, setOpenTask] = useState<
    { id: string; openedFrom: string } | undefined
  >(undefined)
  const onOpenTask = useCallback((id: string) => {
    setOpenTask({ id, openedFrom: id })
  }, [])
  // The canvas's zoom: around the view's middle, keeping the pan in step.
  // With no graph, the zoom is just set, for the next one.
  const onZoom = (action: ZoomAction) => {
    if (action === 'fit') {
      canvasControls.current?.fit()
      return
    }
    const next = action === 'actual' ? 1 : clampZoom(zoomStep(zoom, action))
    if (canvasControls.current === null) {
      setZoom(next)
    } else {
      canvasControls.current.zoomTo(next)
    }
  }

  if (project === undefined) return null

  return (
    <CardSubtitleContext value={cardSubtitleState}>
      <PaneToolbar>
        <GraphToolbar
          back={describeRoot(state.history.back.at(-1))}
          forward={describeRoot(state.history.forward[0])}
          onBack={() => {
            go(goBack)
          }}
          onForward={() => {
            go(goForward)
          }}
          tasks={tasks}
          root={root === undefined ? undefined : tasksById.get(root)}
          onPickRoot={pickRoot}
          blockers={blockers}
          onBlockersChange={setBlockers}
          zoom={zoom}
          canFit={graph !== undefined}
          onZoom={onZoom}
        />
      </PaneToolbar>

      {/* The warning takes its room from the canvas, never covering it */}
      <div className="flex h-full flex-col">
        <CycleWarning graph={graph} />
        <div className="min-h-0 flex-1">
          {graph === undefined ? (
            <EmptyGraph reason={noGraphReason(root, tasksById)} />
          ) : (
            // Keyed by root: another root starts with it in view
            <GraphCanvas
              key={root}
              ref={canvas}
              controls={canvasControls}
              graph={graph}
              unblocked={unblocked}
              pan={state.pan}
              onPanChange={setPan}
              zoom={zoom}
              onZoomChange={setZoom}
              onOpenTask={onOpenTask}
              onMakeRoot={makeRoot}
              focusRoot={focusRoot}
            />
          )}
        </div>
      </div>

      <TaskDialog
        task={openTask && tasksById.get(openTask.id)}
        tasksById={tasksById}
        blockerLookup={blockerLookup}
        githubUrl={project.githubUrl}
        onShow={(id) => {
          setOpenTask((current) => current && { ...current, id })
        }}
        onClose={() => {
          // The node that opened the dialog gets the focus back, if it's
          // still in this pane's graph (see `BoardView`)
          if (openTask !== undefined) {
            taskCard(canvas.current, openTask.openedFrom)?.focus()
          }
          setOpenTask(undefined)
        }}
      />
    </CardSubtitleContext>
  )
}

// What the pane with no graph says: no root picked yet, the root is gone
// (its file deleted, or unreadable for now) or it's cancelled
const EMPTY_GRAPH: Record<NoGraphReason, { title: string; hint: string }> = {
  'no-root': {
    title: 'No task picked',
    hint: 'Find a task by its title above to see what it waits for.',
  },
  gone: {
    title: 'The task isn’t there any more',
    hint: 'Its file was removed or can’t be read. Pick another task above.',
  },
  cancelled: {
    title: 'The task was cancelled',
    hint: 'The graph doesn’t show cancelled tasks. Pick another task above.',
  },
}

function EmptyGraph({ reason }: { reason: NoGraphReason }) {
  const { title, hint } = EMPTY_GRAPH[reason]
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 px-4 pb-16 text-center">
      <p className="text-[17px] text-label-secondary">{title}</p>
      <p className="max-w-80 text-[13px] text-label-tertiary">{hint}</p>
    </div>
  )
}
