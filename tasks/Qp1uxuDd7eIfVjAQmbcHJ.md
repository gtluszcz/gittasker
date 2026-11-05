---
title: Place listed tasks below the Graph's root and listing tasks above
version: 8
type: feature
status: finished
updatedAt: 2026-11-05T18:15:58.097Z
createdAt: 2026-11-05T17:56:08.500Z
summary: >-
  The Graph now places what a task lists a row below it and the tasks that
  list it a row above, so "Tasks that list it" has the root at the bottom
  and "Both ways" in the middle, and every blockedBy arrow points up. A
  new "Keep each path’s direction" checkbox in the Links panel (on at the
  start, disabled except with Both ways, counted and reset like the
  others) stops paths from zig-zagging; off, tasks are placed by the steps
  along their shortest path, ties going below. A new root with rows above
  it starts centred in the pane, otherwise near the top as before.
areas: [web]
tags: [graph]
related: [h4ByUELIYc0AyrpNtAy2g, 0yGEIbgcWGX35JYwEUY0x]
blockedBy: [JFPPxuf4jwyVcbk8hF0Mt]
pr: 49
---

## Definition

### Goal

Make the Graph show which side of the root a task is on: what the root
depends on (the tasks it lists, and theirs) below it, what depends on
it (the tasks that list it, and theirs) above it. Today every task is
drawn below the root whatever way it was reached, so with "Tasks that
list it" or "Both ways" there's no telling dependencies from dependents
by position.

### Context

- The Graph view (h4ByUELIYc0AyrpNtAy2g) draws the root at the top and
  the tasks it reaches below it, layer by layer (a layer is a row; a
  task is in the shallowest layer it's reached at).
- The Links control (0yGEIbgcWGX35JYwEUY0x) sets the direction links are
  followed in ("What each task lists", the start; "Tasks that list it";
  "Both ways"), a depth per kind, and a "Consecutive links of one kind"
  checkbox (a path follows only the kind of its first link). With "Both
  ways", a path can go down to a task's blocker and then up to that
  blocker's other dependents, which in this repo reaches nearly every
  task.
- Task JFPPxuf4jwyVcbk8hF0Mt makes blockedBy arrows point from the
  blocker to the blocked task (none on related). With this task, every
  blockedBy arrow then points upward. **Start this task after that one
  is merged** (it's this task's blocker: both change how the Graph
  draws, and done together they'd conflict).
- The Graph also zooms (10%–200%) and pans freely, and keeps the view in
  place relative to the root.

### User's decisions

- "If a node lists other nodes, the other ones go below; if a node is
  listed by other nodes, the others go above."
- A second checkbox in the Links panel for keeping a path's direction
  (the orchestrator's proposal: a path that starts by going down follows
  only what tasks list, one that starts going up only what lists them).
- Its own task, after the arrow-direction task.

### Behaviour

- **Placement:** a task reached by following what a task lists is a row
  below that task; a task reached by following what lists a task is a
  row above it. So:
  - "What each task lists": as today, the root at the top.
  - "Tasks that list it": the root at the bottom, the tasks that list
    it above it, and so on up.
  - "Both ways": the root in the middle, what it depends on below,
    what depends on it above.
- **Rows:** the row of a task is how many steps down (or up) from the
  root its shortest path is; depths in the Links panel still count steps
  from the root, either way. A task appears once: if paths reach it on
  both sides, or in the root's own row (only possible with zig-zags, or
  cycles), it goes where its shortest path puts it; ties go below (my
  default). Record any other rule you need under Decisions.
- **"Keep each path's direction"** (my default label), a new checkbox in
  the Links panel under "Consecutive links of one kind", on at the
  start (my default): a path from the root keeps the direction of its
  first step, down paths following only what tasks list and up paths
  only what lists them. Off, a path may change direction (today's "Both
  ways"), and tasks it reaches are placed by the steps along it (a
  sibling reached by down then up lands in the root's row). It only
  matters with "Both ways": with the other directions it's shown
  disabled, dimmed with a tooltip saying so (my default). The button's
  count and Reset include it; it combines freely with "Consecutive links
  of one kind".
- **Edges** keep their kinds, colours, routing style and arrowheads
  (as set by JFPPxuf4jwyVcbk8hF0Mt); edges between rows run as they do
  today, whichever way up.
- **Where the view starts:** with "What each task lists", a new root
  shows 24px from the top as today; when the graph has rows above the
  root, the view starts with the root centred in the pane instead (my
  default), so both sides are in view. The view still keeps its place
  relative to the root as the graph, settings, zoom or pane size
  change. Fit fits the whole graph.
- **Per pane, copied on split, never stored,** like the other Links
  settings.

### Out of scope

- Calmer routing of edges that run back across rows, and describing
  links to screen readers.

### Docs

- `AGENTS.md`: placement above and below the root, the new checkbox,
  its start value and how it combines with the others, and where the
  view starts.

### Done when

- With each direction, tasks are placed above or below the root as
  described, the checkbox keeps or frees the path's direction, and the
  settings are per pane and copied on split.
- New logic (signed rows, the direction rule, the start view) comes
  with tests.
- The report has screenshots of this repo's graph with "What each task
  lists", "Tasks that list it" and "Both ways" (checkbox on and off), in
  light and dark, plus the panel open.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

Done. The Graph places the tasks a task lists below it and the tasks
that list it above it, so the root is at the top with "What each task
lists", at the bottom with "Tasks that list it" and in the middle with
"Both ways". The Links panel has a second checkbox, "Keep each path’s
direction", on at the start. A new root with rows above it starts
centred in the pane. Every blockedBy arrow now points up.

### What was done

- **Signed rows in the traversal.** A step down (to a listed task) is a
  row lower, a step up (to a listing task) a row higher; a node's layer
  is its row relative to the root's, negative above. The layout needed
  no change: it already sorted layers and routed edges between any rows.
- **The direction rule** (`keepDirection` in the rules and the panel's
  settings): a path keeps the way of its first step. Off, paths may turn
  and tasks are placed by the steps along them (a sibling reached down
  then up is in the root's row). Links the rule doesn't follow aren't
  drawn, like the consecutive rule's. Depth still counts steps from the
  root, down or up alike.
- **Placement of a task reached in different rows**: its shortest path
  decides; among paths as short, below the root beats the root's row,
  which beats above (ties go below), then nearer the root wins. The root
  never moves.
- **The traversal now visits states** (task, kind it may follow, way it
  may go) by their shortest paths only, once per row those paths put
  them in, step by step. Keeping every row at the shortest length (not
  only the first) is what makes the result exactly "the shortest walk,
  ties by the rule above": a row that loses for one task can win for a
  task further on.
- **The checkbox** in the Links panel under "Consecutive links of one
  kind", with its hint ("A path from the root goes only down, to what
  tasks list, or only up, to the tasks that list them."). With "What
  each task lists" or "Tasks that list it" it's disabled and dimmed,
  keeping its value, with the tooltip "Only matters with Both ways". The
  button's count, its tooltip and Reset include it. Both checkboxes are
  now one small component.
- **Start view**: picking a root leaves the pane's pan unset; once the
  canvas has laid out the graph, it centres the root in the pane when
  there are rows above it, or puts it 24px from the top as before, then
  saves that pan. After that the view keeps its place relative to the
  root as settings, zoom and pane size change. Fit is unchanged and fits
  the whole graph.
- **Tests**: the traversal (each direction, both rule settings, ties,
  depth either way, the root never moving), the tie rule, the start view,
  and the settings (count, tooltip, which directions use the rule). The
  brute-force test of every combination of settings now also walks up
  and down with the direction rule and checks each node's row. The
  arrowhead test now checks that every blockedBy arrowhead is on the
  blocked task's bottom and points up, in every direction with the rule
  on and off. AGENTS.md describes placement, the checkbox and the start
  view.

### Screenshots

In the session's scratchpad `shots` folder (this repo's tasks, 1280×800
at 2x), `p1-` with root "Add a Graph view of how tasks relate", Related
1: 01/02 What each task lists (light/dark), 03/04 the panel with the
checkbox disabled, 05/06 Tasks that list it (root at the bottom), 07/08
the panel with Both ways, 09/10 Both ways with the checkbox on (root in
the middle), 11/12 with it off. `p1-r2-` is the same with Related 2, where
off differs visibly (siblings in the root's row, many more tasks).
`p1-links-` uses root "Choose which links the Graph follows and how deep",
whose dependent is blocked by it: its red arrow, above the root, points
up into the blocked task.

### Key findings

- No layout change was needed: every route already leaves its source's
  bottom, so the blockedBy arrowhead (at the source, the blocked task) is
  always on a card's bottom pointing up, wherever the rows are.
- Picking the same root again doesn't restart the view (the canvas is
  keyed by the root, so it isn't remounted); that was already so before
  this task.

### Decisions

- Ties among paths of the same length: below, then the root's row, then
  above (the definition's default), and then the row nearer the root.
  "Nearer" was needed for paths that are equally short but end in
  different rows on the same side (only possible with the rule off).
- The checkbox counts as changed (and is described in the tooltip) with
  every direction, not only Both ways, so Reset and the count never hide
  a setting that will apply when Both ways is picked.
- The start view is worked out by the canvas after the first layout (the
  pan is `undefined` until then), because centring needs the root
  card's height and the pane's height.
- Label "Keep each path’s direction" and the defaults (on at the start,
  disabled with a tooltip outside Both ways, root centred when there are
  rows above) as the definition proposed.

### Follow-ups

- Picking the root that's already shown could restart its view (today
  nothing happens).
