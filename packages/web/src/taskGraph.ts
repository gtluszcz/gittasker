import { settleRows } from '@monorepo/web/src/graphRows'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'

// Which tasks the Graph view shows, and the links between them: from a
// root task, what it waits for below it and what waits for it above it,
// row by row. Only `blockedBy` links count: the task files' `related` lists
// aren't part of the Graph (the user's words: "Related tasks can disappear
// from the tree for now, I'm mostly concerned with blockages"). Pure: the
// view lays the result out (`graphLayout.ts`) and draws it.

// Whether the Graph shows a task. A cancelled one is left out altogether
// (the user's words: "Cancelled tasks should not be displayed in the graph
// at all"): links are read as if it weren't there, so it's not a
// placeholder, and it's not offered as a root.
export function isInGraph(task: ParsedProjectTask): boolean {
  return task.content.status !== 'cancelled'
}

// A step along a path from the root: `down` to a blocker of the current
// task, a row below it; `up` to a task the current one blocks, a row above
// it (the user's words: "if a node lists other nodes, the other ones go
// below; if a node is listed by other nodes, the others go above")
export type GraphStep = 'down' | 'up'

// How far the traversal goes each way: what each Graph pane's Blockers
// control sets (`graphBlockers.ts`, which turns the panel's choices into
// these). A path is followed from tasks fewer steps from the root than
// this (the root is 0 steps away), so 1 shows only the root's own blockers
// (or the tasks it blocks), `Infinity` goes all the way and 0 not at all.
export type GraphRules = Readonly<Record<GraphStep, number>>

// The traversal's rules when none are given, and a Graph pane's at the
// start: every blocker of the root, however far down, and nothing above it
export const DEFAULT_GRAPH_RULES: GraphRules = { down: Infinity, up: 0 }

// A node of the graph: a task, or an id listed with no task behind it (no
// task has it, or its file can't be read), which isn't followed. `layer`
// is its row relative to the root's: 0 the root's, 1 the row below (the
// root's blockers), -1 the row above (the tasks the root blocks), and so
// on.
export type GraphNode = { id: string; layer: number } & (
  | { kind: 'task'; task: ParsedProjectTask }
  | { kind: 'unknown' }
  | { kind: 'unreadable' }
)

// A link between two shown nodes: `from` lists `to` in its `blockedBy`, so
// `to` is the blocker and `from` the task it blocks
export type GraphEdge = { from: string; to: string }

// Whether a link no longer holds work back: its blocker (the edge's `to`) is
// finished. The canvas draws such an edge prominent and the others gray, so
// cleared links light up like a tech tree's (the user's words: "grey lines
// instead of dark and prominent instead of solid"). A placeholder
// (`GraphNode`) can't be seen to be finished, so its links never are. A
// cancelled blocker has no edge at all (`isInGraph`).
export function isEdgeCleared(
  edge: GraphEdge,
  nodes: readonly GraphNode[]
): boolean {
  const blocker = nodes.find((node) => node.id === edge.to)
  return blocker?.kind === 'task' && blocker.task.content.status === 'finished'
}

// The edges in the order to draw them: the cleared ones last, so where lines
// overlap the prominent one is on top. Otherwise in the order given.
export function clearedOnTop<Edge extends { cleared: boolean }>(
  edges: readonly Edge[]
): Edge[] {
  return [...edges].sort((a, b) => Number(a.cleared) - Number(b.cleared))
}

export type TaskGraph = {
  // Every node once, in the order the traversal reached them (step by
  // step from the root, each task's blockers in its list's order, before
  // the tasks it blocks): the root first
  nodes: readonly GraphNode[]
  // Every link followed, between shown nodes, once per pair and direction,
  // in the order they were followed
  edges: readonly GraphEdge[]
}

// What the rules reach, each node in the row of its shortest path
// (`reachGraph`), and the nodes only paths going up reached
export type ReachedGraph = TaskGraph & { onlyAbove: ReadonlySet<string> }

// Where the traversal looks ids up: the project's parsed tasks (every one:
// a cancelled task has to be known, or an id listing it would look like an
// id with no task), and the ids of the task files that can't be read
export type GraphLookup = {
  tasks: ReadonlyMap<string, ParsedProjectTask>
  unreadable: ReadonlySet<string>
}

// The graph from `rootId`, by `rules`: the tasks and links `reachGraph`
// finds, in its rows except where a blocker has to move below a task it
// blocks (`settleRows`), so outside a cycle every `blockedBy` link runs
// down to a lower row. Which tasks and links are shown doesn't depend on
// that. `undefined` when there's no graph from it (`noGraphReason` says
// why): the root is gone, its file can't be read, or it's cancelled.
export function traverseGraph(
  rootId: string,
  lookup: GraphLookup,
  rules: GraphRules = DEFAULT_GRAPH_RULES
): TaskGraph | undefined {
  const reached = reachGraph(rootId, lookup, rules)
  if (reached === undefined) return undefined
  const rows = settleRows(
    rootId,
    new Map(reached.nodes.map((node) => [node.id, node.layer])),
    reached.edges,
    reached.onlyAbove
  )
  return {
    nodes: reached.nodes.map((node) => ({
      ...node,
      layer: rows.get(node.id) ?? node.layer,
    })),
    edges: reached.edges,
  }
}

// What the rules reach from `rootId`, each node in the row of its shortest
// path: the root in row 0, a task a path reaches going `down` (to the
// blockers of the task before it) as many rows below it as the path has
// steps, one going `up` (to the tasks the one before it blocks) as many
// above it. Breadth first, by steps from the root, until nothing new is
// reached. A path only goes one way, as far as that way's rule says, so a
// task that neither blocks the root nor waits for it is never reached, and
// a link no path follows isn't drawn, even between shown tasks. Each node
// appears once, placed by its shortest path; when it's as near both ways
// it goes below the root ("ties go below", the orchestrator's default).
// The root stays in row 0. A link followed to a node already shown (a
// shared blocker, or a cycle) is still an edge, to where that node is. A
// link to or from a task the Graph leaves out (`isInGraph`) isn't followed,
// so it isn't drawn, and what's only reached through that task isn't
// shown. `undefined` when the root isn't a parsed task the Graph shows.
export function reachGraph(
  rootId: string,
  lookup: GraphLookup,
  rules: GraphRules
): ReachedGraph | undefined {
  const root = lookup.tasks.get(rootId)
  if (root === undefined || !isInGraph(root)) return undefined

  const blocked = rules.up > 0 ? blockedIndex(lookup.tasks) : undefined
  const nodes = new Map<string, GraphNode>([
    [rootId, { id: rootId, layer: 0, kind: 'task', task: root }],
  ])
  // How many steps from the root each node's shortest path is
  const nodeSteps = new Map([[rootId, 0]])
  // Puts a node reached in `steps` in `row`: a new node, or one reached in
  // as few steps the other way, which goes below. The root never moves.
  const place = (id: string, steps: number, row: number) => {
    const current = nodes.get(id)
    if (current === undefined) {
      const task = lookup.tasks.get(id)
      nodeSteps.set(id, steps)
      nodes.set(
        id,
        task !== undefined
          ? { id, layer: row, kind: 'task', task }
          : {
              id,
              layer: row,
              kind: lookup.unreadable.has(id) ? 'unreadable' : 'unknown',
            }
      )
    } else if (nodeSteps.get(id) === steps && row > current.layer) {
      nodes.set(id, { ...current, layer: row })
    }
  }
  // What a path going down reached
  const reachedDown = new Set([rootId])
  const edges = new Map<string, GraphEdge>()

  // Where paths from the root have got to (`Visit`), step by step, one way
  // each: a task paths reach both ways (only in a cycle) goes on along
  // each, from each one's own length. A path comes to a task the same way
  // only once, the shortest time, since a longer path's tasks are all
  // reached in fewer steps by the shorter one.
  const start = { id: rootId, task: root, steps: 0 }
  let visits: Visit[] = [
    { ...start, way: 'down' },
    { ...start, way: 'up' },
  ]
  const visited = new Set(visits.map(({ id, way }) => visitKey(id, way)))
  while (visits.length > 0) {
    const next: Visit[] = []
    for (const visit of visits) {
      if (visit.steps >= rules[visit.way]) continue
      const down = visit.way === 'down'
      const steps = visit.steps + 1
      const links = down
        ? visit.task.content.blockedBy
        : (blocked?.get(visit.id) ?? [])
      for (const id of links) {
        const task = lookup.tasks.get(id)
        // Every link, either way, is followed here, so this is the one
        // place that leaves out what the Graph doesn't show
        if (task !== undefined && !isInGraph(task)) continue
        const edge = down
          ? { from: visit.id, to: id }
          : { from: id, to: visit.id }
        edges.set(`${edge.from}\n${edge.to}`, edge)
        place(id, steps, down ? steps : -steps)
        if (down) reachedDown.add(id)
        const key = visitKey(id, visit.way)
        if (task === undefined || visited.has(key)) continue
        visited.add(key)
        next.push({ id, task, steps, way: visit.way })
      }
    }
    visits = next
  }

  return {
    nodes: [...nodes.values()],
    edges: [...edges.values()],
    onlyAbove: new Set([...nodes.keys()].filter((id) => !reachedDown.has(id))),
  }
}

// Why a pane has no graph (`traverseGraph` gave none, or there's no root):
// no root picked, a root that's gone (no task has its id, or its file
// can't be read) or a cancelled one, which comes back if it's reopened
export type NoGraphReason = 'no-root' | 'gone' | 'cancelled'

export function noGraphReason(
  rootId: string | undefined,
  tasks: GraphLookup['tasks']
): NoGraphReason {
  if (rootId === undefined) return 'no-root'
  return tasks.has(rootId) ? 'cancelled' : 'gone'
}

// A task a path from the root has reached (`reachGraph`)
type Visit = {
  id: string
  task: ParsedProjectTask
  // How many links from the root
  steps: number
  // The way the path goes
  way: GraphStep
}

function visitKey(id: string, way: GraphStep): string {
  return `${id}\n${way}`
}

// The ids of the tasks each id blocks, sorted. Never in the order of
// `tasks`: that's newest `updatedAt` first, so finishing a task would move
// it among the ones blocked with it, and its card in the Graph with it.
function blockedIndex(
  tasks: ReadonlyMap<string, ParsedProjectTask>
): ReadonlyMap<string, readonly string[]> {
  const index = new Map<string, string[]>()
  for (const [id, task] of tasks) {
    for (const blocker of task.content.blockedBy) {
      const ids = index.get(blocker)
      if (ids === undefined) index.set(blocker, [id])
      else ids.push(id)
    }
  }
  for (const ids of index.values()) ids.sort()
  return index
}
