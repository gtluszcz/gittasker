import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'

// Which tasks the Graph view shows, and the links between them: from a
// root task, the tasks it lists, layer by layer. Pure: the view lays the
// result out (`graphLayout.ts`) and draws it.

// The two ways a task file links tasks: `blockedBy` (tasks that must be
// finished first) and `related` (loosely coupled tasks). In this order of
// precedence: a task listed in both of another's lists is one `blockedBy`
// link.
export const LINK_KINDS = ['blockedBy', 'related'] as const
export type LinkKind = (typeof LINK_KINDS)[number]

// The kinds of link from strongest to weakest (the user's decision:
// "blocked is a stronger relationship than related"), for the rule that a
// path never goes from a stronger link to a weaker one
// (`GraphRules.noWeakerAfterStronger`). Data, so the order or more kinds
// can come later; every kind is in it once. The Links panel lists the
// kinds in this order.
export const LINK_STRENGTH: readonly LinkKind[] = ['blockedBy', 'related']

// Which way links are followed from a shown task: `listed`, the tasks it
// lists itself (the start, the user's decision); `listing`, the tasks that
// list it; `both`. An edge always points from the task that lists to the
// task it lists, whichever way it was followed.
export type GraphDirection = 'listed' | 'listing' | 'both'

// How the traversal goes: what each Graph pane's Links control sets
// (`graphLinks.ts`, which turns the panel's choices into these). Every
// rule is here, so a setting is a value of these.
export type GraphRules = {
  direction: GraphDirection
  // How deep each kind of link is followed: a link is followed from tasks
  // in layers above this one (the root is layer 0), so 1 follows only the
  // root's links, `Infinity` goes all the way and 0 not at all
  depth: Readonly<Record<LinkKind, number>>
  // Whether a path from the root never goes from a stronger link to a
  // weaker one (`LINK_STRENGTH`): with this on, each link on a path is as
  // strong as the one before it or stronger, so after a `blockedBy` link,
  // `related` links aren't followed (root, blocked by X, X related to Y:
  // Y isn't shown), while a `related` link may lead on to `blockedBy`
  // ones. Links the rule doesn't follow aren't drawn either, even between
  // shown tasks.
  noWeakerAfterStronger: boolean
}

// The traversal's rules when none are given, and a Graph pane's at the
// start (the user's decisions): what each task lists; `blockedBy` all the
// way, `related` one step, so only the root's own related tasks ("the
// default for a task should be related 1 level deep, blocked 'All'"); no
// weaker link after a stronger one
export const DEFAULT_GRAPH_RULES: GraphRules = {
  direction: 'listed',
  depth: { blockedBy: Infinity, related: 1 },
  noWeakerAfterStronger: true,
}

// A node of the graph: a task, or an id listed with no task to show (no
// task has it, or its file can't be read), which isn't followed
export type GraphNode = { id: string; layer: number } & (
  | { kind: 'task'; task: ParsedProjectTask }
  | { kind: 'unknown' }
  | { kind: 'unreadable' }
)

// A link between two shown nodes: `from` lists `to` in its `kind` list
export type GraphEdge = { from: string; to: string; kind: LinkKind }

export type TaskGraph = {
  // Every node once, in the order the traversal reached them (layer by
  // layer, each task's links in its lists' order, `blockedBy` first): the
  // root first
  nodes: readonly GraphNode[]
  // Every link followed, between shown nodes, once per pair and direction
  // (`blockedBy` when both lists have it), in the order they were followed
  edges: readonly GraphEdge[]
}

// Where the traversal looks ids up: the project's parsed tasks, and the
// ids of the task files that can't be read
export type GraphLookup = {
  tasks: ReadonlyMap<string, ParsedProjectTask>
  unreadable: ReadonlySet<string>
}

// The graph from `rootId`, by `rules`: the root in layer 0, the tasks its
// links lead to in layer 1, theirs in layer 2, and so on until nothing new
// is reached (breadth first). A path from the root follows a link of a
// kind only from a step above that kind's depth, and, with
// `noWeakerAfterStronger`, never a weaker link after a stronger one. Each
// node appears once, in the shallowest layer a path reaches it at; a link
// followed to a node already shown (a shared dependency, or a cycle) is
// still an edge, to where that node is. `undefined` when the root isn't a
// parsed task (gone, or its file can't be read).
export function traverseGraph(
  rootId: string,
  lookup: GraphLookup,
  rules: GraphRules = DEFAULT_GRAPH_RULES
): TaskGraph | undefined {
  const root = lookup.tasks.get(rootId)
  if (root === undefined) return undefined

  const listing =
    rules.direction === 'listed' ? undefined : listingIndex(lookup.tasks)
  const nodes = new Map<string, GraphNode>([
    [rootId, { id: rootId, layer: 0, kind: 'task', task: root }],
  ])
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

  // Where paths from the root have got to: a task, how many steps from
  // the root, and the weakest kind they may still follow (an index in
  // `LINK_STRENGTH`: the kinds up to it). Without the rule, every path may
  // follow every kind. With it, a task can be reached by paths of
  // different strengths, e.g. one through a `blockedBy` link and a longer
  // one through `related` links only, which may still follow `related`
  // links: each pair of a task and a weakest kind is visited once, by its
  // shortest path. Breadth first, a task's first visit is also the
  // shallowest layer it's reached at.
  const anyKind = LINK_STRENGTH.length - 1
  const visits: Visit[] = [
    { id: rootId, task: root, layer: 0, weakest: anyKind },
  ]
  const visited = new Set([`${rootId}\n${String(anyKind)}`])
  // Follows a link of `kind` from `visit` to `id`: its edge, a new node in
  // the next layer (or the one already shown) and, for a task, a visit to
  // go on from
  const follow = (
    visit: Visit,
    id: string,
    kind: LinkKind,
    edge: GraphEdge
  ) => {
    addEdge(edge)
    const layer = visit.layer + 1
    const task = lookup.tasks.get(id)
    if (!nodes.has(id)) {
      nodes.set(
        id,
        task !== undefined
          ? { id, layer, kind: 'task', task }
          : {
              id,
              layer,
              kind: lookup.unreadable.has(id) ? 'unreadable' : 'unknown',
            }
      )
    }
    if (task === undefined) return
    const weakest = rules.noWeakerAfterStronger
      ? LINK_STRENGTH.indexOf(kind)
      : anyKind
    const key = `${id}\n${String(weakest)}`
    if (visited.has(key)) return
    visited.add(key)
    visits.push({ id, task, layer, weakest })
  }

  // Breadth first: the visits are in layer order, so going through them
  // as they're added visits each layer after the one above it
  for (const visit of visits) {
    for (const kind of LINK_KINDS) {
      if (visit.layer >= rules.depth[kind]) continue
      if (LINK_STRENGTH.indexOf(kind) > visit.weakest) continue
      if (rules.direction !== 'listing') {
        for (const id of visit.task.content[kind]) {
          follow(visit, id, kind, { from: visit.id, to: id, kind })
        }
      }
      if (listing !== undefined) {
        for (const id of listing[kind].get(visit.id) ?? []) {
          follow(visit, id, kind, { from: id, to: visit.id, kind })
        }
      }
    }
  }

  return { nodes: [...nodes.values()], edges: [...edges.values()] }
}

// A task a path from the root has reached (`traverseGraph`)
type Visit = {
  id: string
  task: ParsedProjectTask
  layer: number
  // The weakest kind of link the path may still follow, as an index in
  // `LINK_STRENGTH`
  weakest: number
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
