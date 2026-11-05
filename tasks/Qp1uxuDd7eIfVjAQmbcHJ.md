---
title: Place listed tasks below the Graph's root and listing tasks above
version: 8
type: feature
status: in_progress
updatedAt: 2026-11-05T18:10:24.011Z
createdAt: 2026-11-05T17:56:08.500Z
summary: >-
  In the Graph, the tasks a task lists go below it and the tasks that list
  it go above it, so with "Both ways" the root sits in the middle; a new
  "Keep each path's direction" checkbox in the Links panel (on at the
  start) stops paths from zig-zagging between the two.
areas: [web]
tags: [graph]
related: [h4ByUELIYc0AyrpNtAy2g, 0yGEIbgcWGX35JYwEUY0x]
blockedBy: [JFPPxuf4jwyVcbk8hF0Mt]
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

In progress: the traversal places tasks above and below the root, the
"Keep each path’s direction" checkbox and the start view are in, with
tests. Next: screenshots, AGENTS.md, the PR.
