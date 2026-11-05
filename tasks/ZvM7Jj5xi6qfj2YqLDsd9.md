---
title: Draw one Graph line for two tasks related both ways
version: 8
type: feature
status: finished
updatedAt: 2026-11-05T19:41:42.073Z
createdAt: 2026-11-05T19:35:10.748Z
summary: >-
  Two tasks that list each other in related are now one gray line in the
  Graph: the canvas lays the graph out with every edge, drops the longer
  route of each two-way related pair (the earlier edge stays on a tie) and
  lays it out again, so the line running down between the cards stays and
  the detour around the rows is gone. blockedBy cycles, mixed kinds and
  one-way links are unchanged; hover uses the drawn edges. Tested under
  every Links setting.
areas: [web]
tags: [graph]
related: [h4ByUELIYc0AyrpNtAy2g, JFPPxuf4jwyVcbk8hF0Mt, Qp1uxuDd7eIfVjAQmbcHJ, m4IdKFdaKJknwKpeeIEWU]
blockedBy: []
pr: 53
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

## Report

### Summary

Two tasks that list each other in `related` are now one gray line in the
Graph: of the two edges, only the one with the shorter route is drawn,
which with Placement is the one running down between the cards. Every
other edge is drawn as before. Implemented and tested; lint and tests
pass. PR #53.

### What was done

- The canvas now lays the graph out through a new pure step: it lays the
  graph out with every edge, finds each pair of `related` edges between
  two tasks one either way, leaves out the one whose route is longer
  (segment lengths added up; on a tie the one the traversal found first
  stays), then lays the rest out again, so the remaining routes only make
  room for what's drawn.
- The canvas's lines, hit areas and hover highlight work from the drawn
  edges only, so hovering the remaining line lights it and both cards,
  and hovering either card lights it. Edge keys are unchanged
  (`from>to`) and stay unique.
- AGENTS.md's Graph section has a "Two-way related links" paragraph (and
  a pointer from Traversal).
- Tests: the pairing (blockedBy cycles, mixed kinds, a task listing
  itself and one-way links are never paired), route length, a two-task
  case (the kept route is under half the dropped one's and is straight
  down), the later edge kept when it's shorter, a same-row pair, ties,
  and a fixture traversed from six roots under every Links setting
  (direction x both depths x Consecutive x Keep direction): exactly one
  edge of each two-way pair is left out, it's the longer one, the kept
  one runs from the upper task down when their rows differ, nothing else
  is dropped, and hover lights the kept line from either end. Mixed
  kinds, blockedBy cycles, one-way links and self-links are checked to
  be drawn whenever the traversal has them.

### Key findings

- When the two tasks are in different rows, the downward edge's route is
  the shorter in every case the tests try (by a channel's depth or more): the other leaves the lower card's bottom, drops into
  the channel under it and climbs back (through a lane outside every row
  when the rows are adjacent or further apart). In one row both routes
  dip into the channel under it; they differ only by the track they get.
- The Links settings needed no special handling: the traversal only has
  both edges when both listings are followed, so a pair is merged
  exactly when the settings follow both ways.

### Decisions

- **Dedup after layout, by measured route length** (not in the traversal
  and not by a fixed rule such as "keep the downward one"): it's what
  "shorter" means on the canvas, it keeps the traversal's graph (and its
  brute-force tests) unchanged, and the layout stays unaware of link
  kinds. The cost is a second layout pass, only when a pair exists;
  graphs are small, so it's negligible.
- The graph is laid out again without the dropped edge, rather than
  reusing the first layout's routes with one hidden: otherwise the
  dropped edge's port, lane and track would leave gaps.
- Ties keep the edge the traversal found first (the definition's
  default). With real layouts, ties practically never happen.

### Follow-ups

- Not checked in the running app (only through the layout tests); worth
  a look in a Graph pane with Both ways or Related depth 2+.

