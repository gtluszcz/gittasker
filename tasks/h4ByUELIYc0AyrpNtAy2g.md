---
title: Add a Graph view of how tasks relate
version: 8
type: feature
status: in_progress
updatedAt: 2026-11-05T12:57:58.033Z
createdAt: 2026-11-05T12:40:05.524Z
summary: >-
  A second pane view, Graph: pick a root task by title in a combobox on
  its controls row, and the pane shows it at the top of a pannable canvas
  with the tasks it lists in blockedBy (red edges) and related (gray
  edges) below it, layer by layer down to the leaves. Nodes look exactly
  like board cards, with the same eye button choosing what they show.
areas: [web]
related: [ZgOxmWCUqcGOgzpjaWDtK, a1YddpI18kVoJnIweIRyO, W0sOFkLWlZpslcEl8bIyU, wsTwMqQIqEphTDYAWgld6]
blockedBy: [wsTwMqQIqEphTDYAWgld6]
---

## Definition

### Goal

See how tasks relate: pick a task and see, as a graph, everything it
depends on or is connected to, so chains of blocked work and clusters of
related work are visible at a glance.

### Context

- The project page is a screen of panes (ZgOxmWCUqcGOgzpjaWDtK). Each
  pane has a header row with a view picker (only Board so far; a view is
  one entry in the list of views) and the split and close buttons, and
  below it the view's own controls row. Every control is 22px tall. A
  board pane's controls row stays on one line by compacting as the pane
  narrows (wsTwMqQIqEphTDYAWgld6), and any new control in a controls row
  must say how it compacts.
- Task files link tasks two ways: `related` (loosely coupled tasks worth
  reading) and `blockedBy` (tasks that must be finished first), since
  format version 8 (a1YddpI18kVoJnIweIRyO). Either list may name an id
  with no task, or a task whose file can't be read.
- Board cards show the title and a subtitle whose items (type, id,
  status, times, PR, tags, areas, worktree) are picked with the eye
  button at the right end of the board's controls row
  (W0sOFkLWlZpslcEl8bIyU). A click on a card opens the task dialog.
- In this repo, following only what each task lists reaches about 16
  tasks from a typical root (35 at most); following links both ways
  reaches nearly every task.

### User's decisions

- A new view named **"Graph"**, "all about relations between tasks",
  offered in the pane's view picker next to Board.
- **Controls row:** a searchbox (combobox) to find the task to start
  from, by its title. The eye button sits where it does on the board
  (right end) and controls what graph nodes show, like on the board.
- **Empty by default:** the graph shows nothing until a task is picked.
  The picked task becomes the root node.
- **Nodes** look exactly like the board's task cards.
- **Edges:** `blockedBy` edges are red, `related` edges are gray. Edges
  are square (orthogonal) with rounded corners.
- **Canvas** that pans.
- **Layout:** root at the top, leaves at the bottom, one layer under
  another from root to leaves, the full tree; positions come from a
  layout algorithm.
- **Which links:** from each shown task, follow what it lists itself
  (its `blockedBy` and `related`), not the tasks that list it. So with C
  blocked by B and B blocked by A, root C shows B below it and A below
  B.
- **Depth:** `related` is followed to the full depth, like `blockedBy`.
- Both of these (which links, how deep) will become settings in the
  Graph's controls row later; build the traversal so that adding them is
  easy, but don't add the settings now.
- **Layout library:** the worker may use `elkjs` for the layout (the
  user's approval), or write its own if that turns out simpler.

### Behaviour

- **Picking the root:** the combobox lists the project's tasks whose
  title contains the typed text (ignoring case), each with its title and
  enough to tell similar ones apart (my default: type icon, short id,
  status). It follows the ARIA combobox pattern: arrows move, Enter
  picks, Escape closes. Picking replaces the root; the box can be
  cleared, which empties the graph again. Broken task files aren't
  listed.
- **The tree:** the root is in the top layer; the tasks it lists are in
  the next layer; their listed tasks in the one below, and so on until
  nothing new is reached. Each task appears once, in the shallowest
  layer it's reached at (my default); an edge to a task already shown
  (a shared dependency, or a cycle) is still drawn, to where that task
  is. A task listed in both `blockedBy` and `related` of the same task
  gets one red edge (my default). Edges show which way they point (my
  default: an arrowhead at the listed task's end).
- **Ids without a task:** a listed id with no task, or one whose file
  can't be read, shows as a small placeholder node saying so, like the
  task dialog's Blocked by row does (my default), and isn't followed.
- **Layout:** no nodes overlap, edges don't pass through nodes, and
  crossings are kept low; nodes in a layer are spaced evenly. Edges run
  as horizontal and vertical segments with rounded corners.
- **Canvas:** dragging the background, or scrolling (trackpad or mouse
  wheel), pans in every direction. When a root is picked, the view
  starts with the root in view, centred horizontally near the top (my
  default). Zoom is out of scope.
- **Nodes** are the board's task cards, the same size and look, with the
  subtitle items chosen by the Graph pane's own eye button (start: the
  board's default). A click on a node opens the task dialog, as on the
  board.
- **Live:** the graph updates as task files change: titles, statuses
  and links. If the root task disappears, the graph empties.
- **Per pane:** the root, the eye choice and the pan position are the
  pane's own state, copied when the pane is split, never stored (like
  every pane setting). Board filters don't apply to the Graph.
- **The controls row** stays on one line at every pane width, following
  the compacting rules for controls rows (the combobox shrinks first,
  my default).

### Out of scope

- The settings for which links to follow and how deep (later, in the
  Graph's controls row).
- Zoom, dragging nodes by hand, re-rooting from a node, filters in the
  Graph, and saving anything.

### Docs

- `AGENTS.md`: the Graph view (controls, traversal rules, layout, edge
  colours, canvas, per-pane state), and where the layout algorithm lives.

### Done when

- Graph is in every pane's view picker; picking a task by title shows
  its tree as described, with red `blockedBy` and gray `related` edges,
  square with rounded corners, root at the top and leaves at the bottom,
  and the canvas pans.
- The traversal and the layout are pure modules with tests: layers,
  each task once, cycles and shared dependencies, missing ids, no
  overlapping nodes.
- The report has screenshots of a real graph (this repo) and of a
  made-up one with a chain, a shared dependency, a cycle and a missing
  id, in light and dark, and of the empty state.
- `yarn lint` and `yarn test` pass.
