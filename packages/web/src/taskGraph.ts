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
}

// The traversal's rules when none are given, and a Graph pane's at the
// start (the user's decisions): what each task lists; `blockedBy` all the
// way, `related` one step, so only the root's own related tasks ("the
// default for a task should be related 1 level deep, blocked 'All'")
export const DEFAULT_GRAPH_RULES: GraphRules = {
  direction: 'listed',
  depth: { blockedBy: Infinity, related: 1 },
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
// is reached (breadth first). Each node appears once, in the shallowest
// layer it's reached at; a link to a node already shown (a shared
// dependency, or a cycle) is still an edge, to where that node is.
// `undefined` when the root isn't a parsed task (gone, or its file can't
// be read).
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
  // Reaches `id` from a node in `layer`: a new node in the next layer, or
  // the one already shown
  const reach = (id: string, layer: number) => {
    if (nodes.has(id)) return
    const task = lookup.tasks.get(id)
    const next = layer + 1
    nodes.set(
      id,
      task !== undefined
        ? { id, layer: next, kind: 'task', task }
        : {
            id,
            layer: next,
            kind: lookup.unreadable.has(id) ? 'unreadable' : 'unknown',
          }
    )
  }

  // Breadth first: the nodes are in layer order, so going through them as
  // they're added visits each layer after the one above it
  for (const node of nodes.values()) {
    if (node.kind !== 'task') continue
    for (const kind of LINK_KINDS) {
      if (node.layer >= rules.depth[kind]) continue
      if (rules.direction !== 'listing') {
        for (const id of node.task.content[kind]) {
          reach(id, node.layer)
          addEdge({ from: node.id, to: id, kind })
        }
      }
      if (listing !== undefined) {
        for (const id of listing[kind].get(node.id) ?? []) {
          reach(id, node.layer)
          addEdge({ from: id, to: node.id, kind })
        }
      }
    }
  }

  return { nodes: [...nodes.values()], edges: [...edges.values()] }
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
