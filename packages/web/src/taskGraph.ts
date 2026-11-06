import { settleRows } from '@monorepo/web/src/graphRows'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'

// Which tasks the Graph view shows, and the links between them: from a
// root task, the tasks it lists below it and the tasks that list it above
// it, row by row. Pure: the view lays the result out (`graphLayout.ts`)
// and draws it.

// Whether the Graph shows a task. A cancelled one is left out altogether
// (the user's words: "Cancelled tasks should not be displayed in the graph
// at all"): links are read as if it weren't there, so it's not a
// placeholder, and it's not offered as a root.
export function isInGraph(task: ParsedProjectTask): boolean {
  return task.content.status !== 'cancelled'
}

// The two ways a task file links tasks: `blockedBy` (tasks that must be
// finished first) and `related` (loosely coupled tasks). In this order of
// precedence: a task listed in both of another's lists is one `blockedBy`
// link.
export const LINK_KINDS = ['blockedBy', 'related'] as const
export type LinkKind = (typeof LINK_KINDS)[number]

// Which way links are followed from a shown task: `listed`, the tasks it
// lists itself (the start, the user's decision); `listing`, the tasks that
// list it; `both`. An edge always points from the task that lists to the
// task it lists, whichever way it was followed.
export type GraphDirection = 'listed' | 'listing' | 'both'

// A step along a path from the root: `down` to a task the current one
// lists, a row below it; `up` to a task that lists it, a row above it (the
// user's words: "if a node lists other nodes, the other ones go below; if
// a node is listed by other nodes, the others go above")
export type GraphStep = 'down' | 'up'

// How the traversal goes: what each Graph pane's Links control sets
// (`graphLinks.ts`, which turns the panel's choices into these). Every
// rule is here, so a setting is a value of these.
export type GraphRules = {
  direction: GraphDirection
  // How deep each kind of link is followed: a link is followed from tasks
  // fewer steps from the root than this (the root is 0 steps away), so 1
  // follows only the root's links, `Infinity` goes all the way and 0 not
  // at all. Steps count along the path, down or up alike.
  depth: Readonly<Record<LinkKind, number>>
  // Whether a path from the root keeps to the kind of its first link (the
  // user's words: "each next link needs to be the same type as the first
  // one from root"): a path that starts with `blockedBy` follows only
  // `blockedBy` links, one that starts with `related` only `related`
  // ones, so root, related to B, B blocked by C doesn't show C, and root,
  // blocked by X, X related to Y doesn't show Y. Links the rule doesn't
  // follow aren't drawn either, even between shown tasks. Off, every kind
  // is followed from every task.
  consecutive: boolean
  // Whether a path from the root keeps the direction of its first step
  // (`GraphStep`): a path that starts down follows only what tasks list,
  // one that starts up only the tasks that list them, so with `both` what
  // the root depends on is below it and what depends on it above, never
  // mixed. Off, a path may turn (down to a blocker, then up to that
  // blocker's other dependents, in the root's row). It only matters with
  // `both`. Links the rule doesn't follow aren't drawn, like
  // `consecutive`'s.
  keepDirection: boolean
}

// The traversal's rules when none are given, and a Graph pane's at the
// start (the user's decisions): what each task lists; `blockedBy` all the
// way, `related` one step, so only the root's own related tasks ("the
// default for a task should be related 1 level deep, blocked 'All'");
// consecutive links of one kind; each path keeping its direction
export const DEFAULT_GRAPH_RULES: GraphRules = {
  direction: 'listed',
  depth: { blockedBy: Infinity, related: 1 },
  consecutive: true,
  keepDirection: true,
}

// A node of the graph: a task, or an id listed with no task behind it (no
// task has it, or its file can't be read), which isn't followed. `layer`
// is its row relative to the root's: 0 the root's, 1 the row below (the
// tasks the root lists), -1 the row above (the tasks that list the root),
// and so on.
export type GraphNode = { id: string; layer: number } & (
  | { kind: 'task'; task: ParsedProjectTask }
  | { kind: 'unknown' }
  | { kind: 'unreadable' }
)

// A link between two shown nodes: `from` lists `to` in its `kind` list
export type GraphEdge = { from: string; to: string; kind: LinkKind }

export type TaskGraph = {
  // Every node once, in the order the traversal reached them (step by
  // step from the root, each task's links in its lists' order,
  // `blockedBy` first, what it lists before what lists it): the root
  // first
  nodes: readonly GraphNode[]
  // Every link followed, between shown nodes, once per pair and direction
  // (`blockedBy` when both lists have it), in the order they were followed
  edges: readonly GraphEdge[]
}

// What the rules reach, each node in the row of its shortest path
// (`reachGraph`), and the nodes that, keeping each path's direction, only
// paths going up reached
export type ReachedGraph = TaskGraph & { onlyAbove: ReadonlySet<string> }

// Where the traversal looks ids up: the project's parsed tasks (every one:
// a cancelled task has to be known, or an id listing it would look like an
// id with no task), and the ids of the task files that can't be read
export type GraphLookup = {
  tasks: ReadonlyMap<string, ParsedProjectTask>
  unreadable: ReadonlySet<string>
}

// Which of two rows a task reached in as few steps either way goes in
// (`reachGraph`): a row below the root before the root's own, the
// root's before one above it ("ties go below", the orchestrator's
// default), then the one nearer the root. True when `row` is the better.
export function betterRow(row: number, than: number): boolean {
  const side = (value: number) => (value > 0 ? 0 : value === 0 ? 1 : 2)
  return (
    side(row) < side(than) ||
    (side(row) === side(than) && Math.abs(row) < Math.abs(than))
  )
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
// path: the root in row 0, a task a path reaches by a step `down` (a task
// the previous one lists) a row below the previous one, by a step `up` (a
// task that lists the previous one) a row above it. Breadth first, by steps from the root, until nothing new
// is reached. A path follows a link of a kind only from fewer steps than
// that kind's depth, with `consecutive` only links of its first link's
// kind, and with `keepDirection` only steps the way its first one went.
// Each node appears once, placed by its shortest path (the fewest steps);
// when such paths put it in different rows, `betterRow` decides. The root
// stays in row 0. A link followed to a node already shown (a shared
// dependency, or a cycle) is still an edge, to where that node is. A link
// to or from a task the Graph leaves out (`isInGraph`) isn't followed, so
// it isn't drawn, and what's only reached through that task isn't shown.
// `undefined` when the root isn't a parsed task the Graph shows.
export function reachGraph(
  rootId: string,
  lookup: GraphLookup,
  rules: GraphRules
): ReachedGraph | undefined {
  const root = lookup.tasks.get(rootId)
  if (root === undefined || !isInGraph(root)) return undefined

  const listing =
    rules.direction === 'listed' ? undefined : listingIndex(lookup.tasks)
  const nodes = new Map<string, GraphNode>([
    [rootId, { id: rootId, layer: 0, kind: 'task', task: root }],
  ])
  // How many steps from the root each node's shortest path is
  const nodeSteps = new Map([[rootId, 0]])
  // Puts a node reached in `steps` in `row`: a new node, or one reached
  // in as few steps in a worse row (`betterRow`). The root never moves.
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
    } else if (nodeSteps.get(id) === steps && betterRow(row, current.layer)) {
      nodes.set(id, { ...current, layer: row })
    }
  }
  // What a path reached other than by keeping to going up
  const reachedNotUp = new Set<string>([rootId])
  const edges = new Map<string, GraphEdge>()
  const addEdge = (edge: GraphEdge) => {
    const key = `${edge.from}\n${edge.to}`
    // The first kind wins: `LINK_KINDS` order, so `blockedBy`
    const current = edges.get(key)
    if (current === undefined) {
      edges.set(key, edge)
    } else if (
      LINK_KINDS.indexOf(edge.kind) < LINK_KINDS.indexOf(current.kind)
    ) {
      edges.set(key, { ...current, kind: edge.kind })
    }
  }

  // Where paths from the root have got to (`Visit`), step by step. A
  // state is a task and what its path may still follow: every kind and
  // either way (the root, or any task without the rules), or, with
  // `consecutive`, the kind of the path's first link and, with
  // `keepDirection`, the way of its first step. A task can be reached by
  // paths of both kinds, or from both sides, and goes on along each, from
  // each one's own length. A state is visited by its shortest paths only,
  // once per row they put it in: a longer path's tasks are all reached in
  // fewer steps by the shorter one, while paths as short decide between
  // rows (`betterRow`) for the tasks they lead to. So a task's first
  // visit is the fewest steps it's reached in.
  const visitedAt = new Map([[stateKey(rootId, 'any', 'any'), 0]])
  let visits: Visit[] = [
    { id: rootId, task: root, steps: 0, row: 0, follows: 'any', heads: 'any' },
  ]
  while (visits.length > 0) {
    const next: Visit[] = []
    // The rows each state of the next step is visited in
    const nextRows = new Map<string, Set<number>>()
    // Follows a link of `kind` from `visit` to `id` by `step`: its edge,
    // the node (new, or placed already) and, for a task, a visit to go on
    // from. Every link, either way, ends up here, so this is the one place
    // that leaves out what the Graph doesn't show.
    const follow = (
      visit: Visit,
      id: string,
      kind: LinkKind,
      step: GraphStep,
      edge: GraphEdge
    ) => {
      const task = lookup.tasks.get(id)
      if (task !== undefined && !isInGraph(task)) return
      addEdge(edge)
      const steps = visit.steps + 1
      const row = visit.row + (step === 'down' ? 1 : -1)
      place(id, steps, row)
      const heads = rules.keepDirection ? step : 'any'
      if (heads !== 'up') reachedNotUp.add(id)
      if (task === undefined) return
      const follows = rules.consecutive ? kind : 'any'
      const key = stateKey(id, follows, heads)
      const at = visitedAt.get(key)
      if (at !== undefined && at < steps) return
      const rows = nextRows.get(key) ?? new Set<number>()
      if (rows.has(row)) return
      rows.add(row)
      nextRows.set(key, rows)
      visitedAt.set(key, steps)
      next.push({ id, task, steps, row, follows, heads })
    }

    for (const visit of visits) {
      for (const kind of LINK_KINDS) {
        if (visit.steps >= rules.depth[kind]) continue
        if (visit.follows !== 'any' && visit.follows !== kind) continue
        if (rules.direction !== 'listing' && visit.heads !== 'up') {
          for (const id of visit.task.content[kind]) {
            follow(visit, id, kind, 'down', { from: visit.id, to: id, kind })
          }
        }
        if (listing !== undefined && visit.heads !== 'down') {
          for (const id of listing[kind].get(visit.id) ?? []) {
            follow(visit, id, kind, 'up', { from: id, to: visit.id, kind })
          }
        }
      }
    }
    visits = next
  }

  return {
    nodes: [...nodes.values()],
    edges: [...edges.values()],
    onlyAbove: new Set([...nodes.keys()].filter((id) => !reachedNotUp.has(id))),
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
  // How many links from the root, and in which row (`GraphNode.layer`)
  steps: number
  row: number
  // The kinds of link the path may still follow: every kind, or one
  follows: 'any' | LinkKind
  // The way the path may still go: either way, or only on as it started
  heads: 'any' | GraphStep
}

function stateKey(
  id: string,
  follows: Visit['follows'],
  heads: Visit['heads']
): string {
  return `${id}\n${follows}\n${heads}`
}

// Per kind, the ids of the tasks that list each id, in the tasks' order
function listingIndex(
  tasks: ReadonlyMap<string, ParsedProjectTask>
): Record<LinkKind, Map<string, string[]>> {
  const index = {
    blockedBy: new Map<string, string[]>(),
    related: new Map<string, string[]>(),
  }
  for (const [id, task] of tasks) {
    for (const kind of LINK_KINDS) {
      for (const listed of task.content[kind]) {
        const listers = index[kind].get(listed)
        if (listers === undefined) index[kind].set(listed, [id])
        else listers.push(id)
      }
    }
  }
  return index
}
