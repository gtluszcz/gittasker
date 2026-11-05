---
title: Draw one Graph line for two tasks related both ways
version: 8
type: feature
status: in_progress
updatedAt: 2026-11-05T19:36:11.746Z
createdAt: 2026-11-05T19:35:10.748Z
summary: >-
  When two tasks list each other in related, the Graph draws two gray lines
  between their cards today (one of them a long detour around the rows).
  Draw only one, the one with the shorter route, since a related link has
  no direction.
areas: [web]
tags: [graph]
related: [h4ByUELIYc0AyrpNtAy2g, JFPPxuf4jwyVcbk8hF0Mt, Qp1uxuDd7eIfVjAQmbcHJ, m4IdKFdaKJknwKpeeIEWU]
blockedBy: []
---

## Definition

### Goal

In the Graph view, two tasks that list each other in `related` should be
joined by one line, not two. A related link has no direction (no
arrowhead since JFPPxuf4jwyVcbk8hF0Mt), so the second line adds nothing
and clutters the picture.

### Context

- Today the Graph draws one edge per listing: an edge runs from the task
  that lists the link to the listed one. When A lists B in `related` and B
  lists A in `related`, both edges are drawn. With Placement
  (Qp1uxuDd7eIfVjAQmbcHJ) the lister sits above the listed task, so one
  of the two runs straight down between the cards and the other leaves
  the lower card's bottom and loops around the outside of the rows to
  reach the upper card: a long, confusing detour (the user's screenshot
  showed exactly this).
- `blockedBy` edges have a direction (arrowhead at the blocked task), so
  two tasks blocking each other (a cycle) are two different facts and
  stay two edges.
- A task listed in both lists of another is already one `blockedBy` edge
  (h4ByUELIYc0AyrpNtAy2g).

### User's decisions

- "related is bidirectional so this should be just one connection,
  ideally the shorter one."

### Behaviour

- When the Graph would draw a `related` edge from A to B and one from B
  to A, it draws just one of them: the one whose route on the canvas is
  shorter. In the usual case that's the one running directly between the
  two cards rather than around the rows. When both routes are equally
  long, either is fine (my default: the one the traversal found first).
- The pair counts as one link only when both edges would be drawn under
  the pane's Links settings (direction, depths, Consecutive links, Keep
  each path's direction). If the settings only follow one of the two
  listings, that one edge is drawn as today, whatever its route.
- Hovering the remaining line lights it and both cards, as for any edge;
  hovering either card lights it. Nothing else about hover changes.
- Unchanged: `blockedBy` edges (two tasks blocking each other keep two
  arrows), one-way `related` links, a task listed in both of another's
  lists (one `blockedBy` edge), a task listing itself, placeholders, the
  traversal (which tasks are shown and where), and the layout of every
  other edge. With one line fewer, the layout may route the remaining
  lines more tightly; that's expected.

### Out of scope

- Merging edges of different kinds between the same two tasks (A
  `blockedBy` B and B `related` A stay two lines).
- Any change to how tasks are placed or which are shown.

### Docs

- AGENTS.md's Graph section (Traversal / Layout, where edges are
  described) says a two-way `related` link is one line, the shorter one.

### Done when

- Two tasks related both ways show one gray line between them in every
  Links direction setting in which both listings are followed, and it's
  the shorter of the two routes.
- A one-way related link, and two tasks blocking each other, look as
  before.
- The new logic has tests; `yarn lint` and `yarn test` pass.
