---
title: Add a Graph view of how tasks relate
version: 8
type: feature
status: finished
updatedAt: 2026-11-05T13:42:27.871Z
createdAt: 2026-11-05T12:40:05.524Z
summary: >-
  A second pane view, Graph: a root combobox (find a task by title) and
  the eye button in its controls row; the root at the top of a canvas
  that pans by scrolling or dragging, the tasks it lists in blockedBy
  (red) and related (gray) below it layer by layer, each once, missing
  or unreadable ids as placeholders. Nodes are the board's cards; edges
  are orthogonal with rounded corners and arrowheads, laid out by our own
  layered layout (not elkjs). Traversal takes its rules (direction,
  depth per link kind) as a parameter for the planned settings.
areas: [web]
tags: [graph]
related: [ZgOxmWCUqcGOgzpjaWDtK, a1YddpI18kVoJnIweIRyO, W0sOFkLWlZpslcEl8bIyU, wsTwMqQIqEphTDYAWgld6]
blockedBy: [wsTwMqQIqEphTDYAWgld6]
pr: 44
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

## Report

### Summary

Graph is in every pane's view picker. Picking a task by title in the
controls row's combobox shows it at the top of a pannable canvas, with the
tasks it lists in `blockedBy` (red edges) and `related` (gray edges) below
it, layer by layer to the leaves; nodes are the board's cards, chosen with
the Graph pane's own eye button. `yarn lint` and `yarn test` pass.

### What was done

- **Graph view**, one new entry in the pane views (the picker offers
  Board and Graph). Its state per pane: the root, the eye's choice (the
  board's default to start) and the pan; a split copies all three, nothing
  is stored.
- **Controls row:** the root combobox and, at the right end, the eye
  button (the board's own component, moved out of the board toolbar so
  both views use it). The combobox follows the ARIA combobox pattern
  (list autocomplete): a text box with a magnifying glass; typing lists
  the tasks whose title contains the text, ignoring case, in the board's
  order, the first match active; each option has a check on the current
  root, the type icon, the title, the status dot and the short id
  (broken files aren't listed). Down and Up open the list and move through
  it, wrapping; Enter picks; Escape closes the list, or clears the box
  when it's closed; Tab or a press outside closes it; the focus stays in
  the box (the active option is its active descendant). Not editing, the
  box shows the root's live title. Its X, Escape, or leaving it empty
  clears the root, which empties the graph. The panel is the shared
  Popover; its focus return now goes to the trigger's first button or
  text box, so closing the list leaves the focus in the box.
- **Compacting:** the combobox takes the row's free space (up to 24rem)
  and is the only thing that shrinks; the eye never moves. At the 288px
  pane minimum the box is about 230px wide, so the row stays on one line
  with no steps of its own.
- **Traversal** (a pure, tested module): breadth first from the root,
  following what each shown task lists itself, `blockedBy` then
  `related`, each in its list order, to the full depth. Each task once, in
  the shallowest layer it's reached at; links to a task already shown
  (shared dependencies, cycles, a task listing itself) are still edges; a
  task in both lists of another is one red edge; an id with no task or an
  unreadable file is a placeholder node, once per id, not followed. The
  rules are a parameter: a direction (`listed`, the user's rule;
  `listing`; `both`) and a depth per link kind (`Infinity` all the way, 0
  off). Only the defaults are used; the settings can set the others
  later.
- **Layout** (a pure, synchronous, tested module): layers as rows, the
  barycenter heuristic for the order within rows (sweeps down and up,
  keeping the order with the fewest crossings), nodes evenly spaced, every
  row centred on one axis. Edges leave a node's bottom from ports of their
  own and run sideways in the channel under the row: into the top of a
  node in the next row, back up into the bottom of a node in the same
  row, or (an edge back up to an earlier row, e.g. a cycle) round the
  outside along a lane, into the target from the channel next to it. Each
  sideways segment gets its own track, stacked to cross the fewest
  others, so edges never run along each other or through a node. A
  separate tested module draws a route with rounded corners and an
  arrowhead at the listed task.
- **Canvas:** a scroller that pans by scrolling (trackpad or wheel) or
  dragging the background, with a margin around the drawing, centred
  when it's narrower than the pane; no zoom. Nodes are the board's card
  component, now its own file (16rem wide, the board column's width),
  measured before paint and laid out again when one changes size (an
  edited title, the eye's choice). A click on a node opens the task
  dialog, as on the board. A picked root starts centred, 24px from the
  top.
- **Live:** retitling a task and adding a link to it updated the graph
  in place; a root whose file became unreadable emptied the graph ("The
  task isn't there any more"), and it came back when the file was fixed.
- `AGENTS.md` describes the Graph view (controls, traversal rules,
  layout, edge colours, canvas, per-pane state, where each part lives).

### Tests and checks

- New tests: the traversal (chains, layers, list order, shared
  dependencies, a task reached at two depths, cycles, a self link, both
  lists, placeholders once per id, a missing or unreadable root, and the
  rules: depth per kind, a kind off, `listing`, `both`); the layout (a
  chain straight down, even spacing with the root centred, row heights,
  a shared dependency with a cycle, a self link, links within a row and a
  placeholder, a long edge down, crossing removal, determinism, and 30
  pseudo-random graphs of up to 32 nodes checked for every rule: no
  overlapping nodes, rows top to bottom, every segment horizontal or
  vertical, every edge from its source's border to its target's and never
  through a node, no two edges along each other); edge paths; the root
  search.
- In Chrome (headless, standalone server on port 3200): a made-up repo
  with a chain, a shared dependency, a cycle, a link within a row, a
  missing id and an unreadable file, in light and dark; this repo's graph
  from this task (36 tasks); the empty state; the combobox's keys; wheel
  and drag panning; a split copying the root and pan; a narrow pane; a
  node opening the dialog and the focus coming back; the eye; live edits.

### Key findings

- In this repo most links are `related` to older tasks, many of which are
  in the same layer or a higher one, so this repo's full graph from a
  recent task has many edges going back up round the sides. It's correct
  but busy; see Follow-ups.
- The browser keeps a scroll position in range when a pane is resized,
  and that scroll can arrive before the resize observer. The canvas tells
  those scrolls from the user's by the scroller's and the content's sizes,
  so a resize never changes the saved pan (it was briefly losing the
  root's place when a divider was dragged).

### Decisions

- **Own layout, not `elkjs`.** ELK chooses its own layers, but ours are
  fixed by the traversal (each task in the shallowest layer it's reached
  at, so edges can stay in a row or go back up); it's also async, about
  1.4MB and wants a web worker. Our graphs are small (36 nodes at most
  here), so a synchronous layered layout runs in a few milliseconds,
  before paint, and is deterministic. No new dependency.
- Nodes are 16rem wide (a board column's base width); placeholders are as
  wide as their text, with a dashed border, saying "No task with this id"
  or "The task's file can't be read" with the id (the dialog's wording).
- Edges into a node of the same row or an earlier one enter its bottom,
  arrow pointing up, rather than wrapping round to its top.
- Rows are evenly spaced and centred rather than aligned under their
  parents, as the definition asks for even spacing.
- The node list is in the traversal's order (layer by layer) for the
  keyboard and screen readers; edges are decoration, hidden from screen
  readers.
- A root that's gone keeps its id in the pane, so a file that's briefly
  unreadable while it's rewritten comes back; the pane says the task
  isn't there meanwhile.
- The pan is saved 200ms after the last scroll, not on every frame, since
  saving re-renders the pane screen.
- Picking from the combobox also starts the pan over (the new root in
  view); typing replaces the title (the box selects it on focus).

### Follow-ups

- Make big graphs calmer: route edges that go back up through gaps
  between nodes instead of round the outside, or let the planned link
  settings leave such edges out (in this repo most of them are `related`).
- Tell screen readers how nodes are linked (e.g. each node naming what it
  lists), since the edges are visual only.
- The settings for which links to follow and how deep (out of scope here;
  the traversal already takes them).
