import { useCallback, useMemo, useRef, useState } from 'react'
import type { BlockerLookup } from '@monorepo/web/src/blockers'
import { CardSubtitleContext } from '@monorepo/web/src/boardLayout'
import type { CardSubtitleState } from '@monorepo/web/src/boardLayout'
import { GraphCanvas } from '@monorepo/web/src/components/GraphCanvas'
import { PaneToolbar } from '@monorepo/web/src/components/PaneToolbar'
import { GraphToolbar } from '@monorepo/web/src/components/GraphToolbar'
import { taskCard } from '@monorepo/web/src/components/TaskCard'
import { TaskDialog } from '@monorepo/web/src/components/TaskDialog'
import { graphRules } from '@monorepo/web/src/graphLinks'
import type { GraphLinkSettings } from '@monorepo/web/src/graphLinks'
import { START_PAN } from '@monorepo/web/src/graphPane'
import type { GraphPan, GraphPaneState } from '@monorepo/web/src/graphPane'
import type { PaneViewProps } from '@monorepo/web/src/paneViews'
import { selectBoardTasks } from '@monorepo/web/src/projectSelectors'
import { traverseGraph } from '@monorepo/web/src/taskGraph'
import { useProject, useProjectSelector } from '@monorepo/web/src/useProject'

// The Graph view of a pane (`paneViews.ts`): how tasks relate. The task
// picked in the controls row's combobox is the root, at the top of a
// canvas that pans, and under it, layer by layer, the tasks its links lead
// to, `blockedBy` (red edges) and `related` (gray edges), as the Links
// control sets (`traverseGraph` with the pane's `graphRules`, laid out by
// `layoutGraph`). Nodes are the
// board's task cards, showing what the eye button chose; a click opens
// the task dialog. Live: the graph follows edits to the task files. Every
// setting is the pane's own (`GraphPaneState`); the board's filters don't
// apply here.
export function GraphView({ state, setState }: PaneViewProps<GraphPaneState>) {
  const { project } = useProject()
  const { tasks, broken } = useProjectSelector(selectBoardTasks)
  const { root, subtitle, links } = state
  const tasksById = useMemo(
    () => new Map(tasks.map((task) => [task.task.id, task] as const)),
    [tasks]
  )
  const unreadable = useMemo(
    () => new Set(broken.map(({ task }) => task.id)),
    [broken]
  )
  // `undefined` with no root, or a root that's gone or unreadable: the
  // graph is empty then
  const graph = useMemo(
    () =>
      root === undefined
        ? undefined
        : traverseGraph(
            root,
            { tasks: tasksById, unreadable },
            graphRules(links)
          ),
    [root, tasksById, unreadable, links]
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
  const setRoot = useCallback(
    (root: string | undefined) => {
      // A new root starts with it in view, near the top
      setState((current) => ({ ...current, root, pan: START_PAN }))
    },
    [setState]
  )
  // A change applies at once; the pan, kept relative to the root's card,
  // keeps the root where it is
  const setLinks = useCallback(
    (links: GraphLinkSettings) => {
      setState((current) => ({ ...current, links }))
    },
    [setState]
  )
  const setPan = useCallback(
    (pan: GraphPan) => {
      setState((current) => ({ ...current, pan }))
    },
    [setState]
  )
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
  const canvas = useRef<HTMLDivElement>(null)

  if (project === undefined) return null

  return (
    <CardSubtitleContext value={cardSubtitleState}>
      <PaneToolbar>
        <GraphToolbar
          tasks={tasks}
          root={root === undefined ? undefined : tasksById.get(root)}
          onPickRoot={setRoot}
          links={links}
          onLinksChange={setLinks}
        />
      </PaneToolbar>

      {graph === undefined ? (
        <EmptyGraph missing={root !== undefined} />
      ) : (
        // Keyed by root: another root starts with it in view
        <GraphCanvas
          key={root}
          ref={canvas}
          graph={graph}
          pan={state.pan}
          onPanChange={setPan}
          onOpenTask={onOpenTask}
        />
      )}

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

// The pane with no graph: no root picked yet, or the root is gone (its
// file deleted, or unreadable for now)
function EmptyGraph({ missing }: { missing: boolean }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 px-4 pb-16 text-center">
      <p className="text-[17px] text-label-secondary">
        {missing ? 'The task isn’t there any more' : 'No task picked'}
      </p>
      <p className="max-w-80 text-[13px] text-label-tertiary">
        {missing
          ? 'Its file was removed or can’t be read. Pick another task above.'
          : 'Find a task by its title above to see what it’s blocked by and related to.'}
      </p>
    </div>
  )
}
