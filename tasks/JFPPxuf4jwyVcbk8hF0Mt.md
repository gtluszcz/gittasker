---
title: Point Graph arrows from blocker to blocked, none on related
version: 8
type: feature
status: finished
updatedAt: 2026-11-05T17:59:34.986Z
createdAt: 2026-11-05T17:47:59.033Z
summary: >-
  The Graph's blockedBy edges now have their arrowhead at the blocked
  task, pointing from the blocker to the task it blocks, and related edges
  have none, in every Links direction and at every zoom. Each link kind's
  style says where its arrowhead goes; layout, routing and colours are
  unchanged. The Links panel's legend draws each kind like its edges (an
  arrowhead for Blocked by, a plain line for Related).
areas: [web]
tags: [graph]
related: [h4ByUELIYc0AyrpNtAy2g, 0yGEIbgcWGX35JYwEUY0x]
blockedBy: []
pr: 48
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

## Report

### Summary

Done. A `blockedBy` edge's arrowhead is now at the blocked task's end,
so it points from the blocker to the task it blocks, and `related`
edges have no arrowhead. This holds in every direction setting and at
every zoom. The Links panel's legend is drawn like the edges: Blocked by
with an arrowhead, Related as a plain line. Nothing else changed.

### What was done

- Drawing an edge's route now takes where its arrowhead goes: at the
  route's start, its end or nowhere. Rounded corners, the arrowhead's
  size and its tip on the card's edge are unchanged. With no arrowhead
  the line runs the whole route, from card edge to card edge.
- Each link kind's style says where its arrowhead goes: `blockedBy` at
  the start of the route, `related` none. Routes always run from the
  task that lists the link to the listed task, whichever way the link
  was followed, so the start of a `blockedBy` route is the blocked
  task. The layout and traversal weren't touched.
- The canvas draws an arrowhead only when the edge has one. The line
  width (1.5px at 100%, never thinner than one screen pixel) is
  unchanged. It's now shared with the legend.
- Legend: each Depth row's swatch (it was a 2px bar) is now a short line
  drawn with the same edge-drawing code, width and colour as the graph.
  Blocked by has an arrowhead at its right end and Related is a plain
  line. It fits the compact rows (18×8px).
- Tests: new cases for an arrowhead at the start (also on a route that
  turns back up) and for no arrowhead. A new end-to-end test runs the
  traversal, the layout and the edge drawing for every direction and
  many roots. It covers cycles, a task in both of another's lists (one
  `blockedBy` edge) and a task listing itself. For every `blockedBy`
  edge it checks that the arrowhead's tip is where the route meets the
  blocked task and lies on that task's border. For every `related` edge
  it checks there is no arrowhead.
- AGENTS.md: replaced "Edges always point at the listed task" and "an
  arrowhead at the listed task's end" with the new rule, described the
  legend's lines, and noted that the Graph's drawing is the exception
  to "no inline `<svg>`".

### Screenshots

In `/private/tmp/claude-501/-Users-gtluszcz-Code-gittasker/b535b8c3-b6b7-405c-b1d9-b8e61a0c0394/scratchpad/shots/`:

- `a1-01-listed-light.png`, `a1-02-listed-dark.png`: "What each task
  lists" from h4ByUELIYc0AyrpNtAy2g (the Graph view task). Its blocker,
  wsTwMqQIqEphTDYAWgld6, is below it, and the red arrow points up into
  h4By. The four related tasks have plain gray lines.
- `a1-03-panel-dark.png`, `a1-04-panel-light.png`: the Links panel's
  legend.
- `a1-05-listing-light.png`, `a1-06-listing-dark.png`: "Tasks that list
  it" from wsTw (Related 2, consecutive links off, so both kinds show).
  h4By is below it with the red arrowhead on h4By's bottom, pointing
  from wsTw to h4By. Its related tasks have plain gray lines.
- `a1-07-listing-10-dark.png`, `a1-08-listing-200-dark.png`,
  `a1-09-listing-200-light.png`: the same graph at 10% and 200%.

### Key findings

- The second red edge in the "Tasks that list it" shots (from
  0yGEIbgcWGX35JYwEUY0x to WCado3gcz3YJL1IsvCyKs) comes from a copy of
  WCado's file in another worktree that lists 0yGE as a blocker. The
  dashboard shows the newest copy across worktrees. It's not part of
  this task.
- With "Tasks that list it", an edge to the root's blocker goes up from
  the blocked task. So its arrowhead now sits on the bottom of the lower
  card, at the end of a route that wraps round from the card above.
  That's correct but roundabout. Calmer routing is out of scope (see
  Follow-ups).

### Decisions

- Where the arrowhead goes is defined per link kind, next to its colours
  (`arrow`: `start`, `end` or `none`), instead of by flipping the edges.
  This keeps the layout's edge order and the traversal's
  "from lists to" edges as they were, so nothing but the arrowheads can
  move.
- The legend's arrowhead points right (its own drawing direction), not
  "start" like on the canvas. A legend line has no tasks at its ends;
  it only has to show that the kind has an arrowhead.
- The legend draws with the canvas's edge code, not a new icon: it's a
  piece of the graph's drawing, and this way it can't drift from the
  edges. The old background-colour classes for the swatch were dropped
  because nothing uses them now.

### Follow-ups

- Calmer routing for edges that point back up, e.g. a blocker above its
  blocked task under "Tasks that list it" (already out of scope in the
  definition).
