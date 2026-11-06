---
title: Highlight unblocked tasks in the Graph
version: 8
type: feature
status: to_do
updatedAt: 2026-11-06T11:19:22.338Z
createdAt: 2026-11-06T11:17:28.210Z
summary: >-
  Graph cards of tasks that can be started now get a prominent border, black
  in the light theme and white in the dark one, so the marked cards show what
  to do next and what can be done in parallel.
areas: [web]
tags: [graph]
related: [lYS6xzps4wUj6NFJrL9vC, h4ByUELIYc0AyrpNtAy2g]
blockedBy: []
---

## Definition

### Goal

The user works through one task graph as they finish tasks, and wants to see
at a glance what they can do next and what can be done in parallel. Marking
the cards that are unblocked answers both, without changing where any card
sits.

### Context

- The Graph view draws a root task and its blockers as cards, the same card
  as the board. Finished tasks are drawn like every other task, and the
  user wants that to stay.
- Today nothing shows whether a card's blockers are finished: the user has
  to follow the arrows and read each blocker's status.
- The Graph's shape must stay stable as work goes on (the user's decision):
  marking a task changes how its card looks, never its place.

### User's decisions

- "I do want the cards that are unblocked to be highlighted with a border in
  prominent color (white/black)."

### Behaviour

- A card gets the border when its task is unblocked: its status is
  `backlog` or `to_do`, and every task in its `blockedBy` is `finished`.
  A task with no blockers is unblocked. The root can be marked like any
  other card.
- `in_progress`, `finished` and `cancelled` tasks are never marked: they
  aren't something to pick up next (my default).
- Blockers are read from all the project's tasks, not from what the graph
  shows, so a blocker the pane doesn't draw still keeps a task from being
  marked.
- A cancelled blocker doesn't block, as the Graph already reads links as if a
  cancelled task weren't there (my default).
- A blocker id with no task, or whose file can't be read, keeps the task
  blocked, since it can't be seen to be finished (my default). Tasks in a
  `blockedBy` cycle are never marked, as none of them can be finished.
- The border is black in the light theme and white in the dark one, following
  the theme picker (Auto, Light, Dark), and is clearly stronger than anything
  else on a card.
- It's live: finishing a blocker marks the tasks it was holding back, and
  starting a task clears its mark, as the files change.
- Marking never changes a card's size or place, and the layout and pan stay
  as they are.
- Placeholder nodes are never marked. Hover dimming, focus rings, clicks and
  Shift+click work as before on marked cards.
- The board's cards don't change: the mark is only in the Graph (my default).

### Out of scope

- Moving cards or rows, or any other change to the layout.
- Showing the same mark on the board.

### Docs

- `AGENTS.md` covers the mark and its rule.

### Done when

- In the Graph, exactly the tasks the rule above names have the border, in
  both themes, and it updates live when a task file changes.
- A marked card has the same size and position as it had unmarked.
- The rule has logic tests, including a blocker the pane doesn't show, a
  cancelled blocker, an id with no task, an unreadable file and a cycle.
- `yarn lint` and `yarn test` pass.
