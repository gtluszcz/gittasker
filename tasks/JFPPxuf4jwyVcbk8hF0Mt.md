---
title: Point Graph arrows from blocker to blocked, none on related
version: 8
type: feature
status: to_do
updatedAt: 2026-11-05T17:47:59.033Z
createdAt: 2026-11-05T17:47:59.033Z
summary: >-
  In the Graph, a blockedBy edge's arrow points from the blocking task to
  the blocked one (the other way from today), and related edges have no
  arrowhead at all, since related links have no direction.
areas: [web]
tags: [graph]
related: [h4ByUELIYc0AyrpNtAy2g, 0yGEIbgcWGX35JYwEUY0x]
blockedBy: []
---

## Definition

### Goal

Make the Graph's edges read the way the user thinks about the links:
work flows from a blocker to the task it blocks, so the arrow should
point that way; and "related" is a loose, two-way connection, so it
shouldn't have a direction at all.

### Context

- The Graph view (h4ByUELIYc0AyrpNtAy2g) draws each link between shown
  tasks as an orthogonal edge with rounded corners: `blockedBy` red,
  `related` gray. Today every edge has an arrowhead at the end of the
  task that's listed, so "A is blocked by B" is an arrow from A to B (it
  points at the blocker), and "A is related to B" is an arrow from A to
  B.
- The Links control (0yGEIbgcWGX35JYwEUY0x) can follow links either
  way; whichever way a link was followed, its arrow always points the
  same way (at the listed task). Its panel shows each kind's edge colour
  as a legend.

### User's decisions

- "The related links should have no arrow; the blocked links should have
  an arrow that points from the blocking node to the blocked."

### Behaviour

- **Blocked by:** if A is blocked by B, the edge's arrowhead is at A's
  end: it points from B (the blocker) to A (the blocked task). With the
  start settings (the root at the top, its blockers below it), the
  arrows point up towards the tasks they block.
- **Related:** no arrowhead at either end; the line ends at the card's
  edge, cleanly.
- **Every case keeps the rule:** whichever direction the Links control
  follows links in, and for a task listed in both of another's lists
  (one blockedBy edge), cycles and a task listing itself.
- **Nothing else moves:** which tasks and edges are shown, the layout,
  the routing, the colours and the rounded corners stay as they are;
  only where the arrowheads are drawn changes. An arrowhead still ends
  exactly at the card's edge and looks the same at every zoom.
- **Legend** (my default): the Links panel's swatches match, the
  Blocked by swatch with an arrowhead, the Related one a plain line, if
  it fits the panel's compact rows; otherwise leave them as they are and
  say why.

### Out of scope

- Calmer routing of edges that point back up, and describing links to
  screen readers.

### Docs

- `AGENTS.md`: where arrowheads are drawn (blockedBy from blocker to
  blocked, none on related), replacing "an arrowhead at the listed
  task's end" and "its arrow always points at the task that's listed".

### Done when

- BlockedBy edges point from the blocker to the blocked task and related
  edges have no arrowhead, in every direction setting, at every zoom.
- New or changed logic (where an edge's arrowhead goes) comes with
  tests.
- The report has screenshots of this repo's graph with both kinds of
  edge, with "What each task lists" and with "Tasks that list it", in
  light and dark.
- `yarn lint` and `yarn test` pass.
