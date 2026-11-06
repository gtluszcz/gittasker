---
title: Highlight unblocked tasks in the Graph
version: 8
type: feature
status: finished
updatedAt: 2026-11-06T11:27:00.907Z
createdAt: 2026-11-06T11:17:28.210Z
summary: >-
  Graph cards of tasks that can be started now (backlog or to do, every blocker
  finished, read from all the project's tasks) have a border in the label
  colour, black in light and white in dark, like the available nodes of a tech
  tree. It takes no room, stays at least 2 screen pixels thick when zoomed out,
  and updates live; other cards and the board are unchanged.
areas: [web]
tags: [graph]
related: [lYS6xzps4wUj6NFJrL9vC, h4ByUELIYc0AyrpNtAy2g]
blockedBy: []
pr: 60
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

## Report

### Summary

Finished. In the Graph, the card of every task that can be started now has a
border, black in the light theme and white in the dark one, live as task files
change. Nothing else about the Graph changed: no card moves or changes size,
and the board's cards are as they were.

### What was done

- The rule is a pure function with logic tests, read through a memoized
  selector over all the project's tasks, so it's worked out once per change to
  the tasks, for every pane, and neither the Links settings nor what a pane
  draws can affect it.
- The Graph passes the result to its task cards. The board passes nothing, and
  placeholders aren't task cards, so neither is ever marked.
- The border is an inset box shadow in the `label` colour token, which is
  exactly black in light and white in dark, and follows the theme picker.
- Screen readers get "(unblocked)" as part of the card's name.
- `AGENTS.md` covers the mark and its rule.

### How it was checked

- 20 logic tests, covering each status, a blocker the pane doesn't show, a
  cancelled blocker, an id with no task, an unreadable file, cycles (one with
  its blockers finished and one running through a cancelled task), a chain as
  it's finished, and the border's width at each zoom.
- A one-off run of the built web in Electron against a throwaway repo and
  server (not committed):
  - the right cards were marked for a small tree of every status, and a cycle
    and a missing blocker left theirs unmarked;
  - computed colour black in Light, white in Dark;
  - finishing a blocker on disk marked the task it held back, with no reload,
    and all six cards' boxes were identical before and after;
  - with real input events on a marked card: hover dims the right cards, the
    focus ring shows, a click opens the dialog, Escape closes it, and
    Shift+click makes it the root without opening the dialog.
- Screenshots at 100%, 25% and 10% zoom: the marked cards stand out at each.

### Key findings

- Tailwind's `shadow-[...]` reads a `var()` width as the shadow's colour and
  wraps it in its own colour variable. That only worked by accident, so the
  card uses a plain arbitrary `box-shadow` property instead.

### Decisions

- **Tech tree (the user's framing, relayed by the orchestrator):** "this is
  supposed to feel like a tech tree in a game, that you unblock as you
  progress". The border is the "available to unlock" state of a node, and that
  shaped it in three ways:
  - it has to read at a glance across the whole graph, so it scales with the
    card but never gets thinner than 2 screen pixels when zoomed out; without
    that it would be 0.2 screen pixels at 10%, just where the whole tree is in
    view;
  - it's a solid, full-strength border, so several marked cards read as a set;
  - locked and finished cards aren't dimmed or restyled: only marked cards
    change, and finished tasks are drawn like all the others.
- 2px at 100%: clearly stronger than anything else on a card, without
  crowding the text.
- Inset rather than outside the card: it takes no room, so size and place
  can't change, and it doesn't cover the arrowheads that touch the card's edge.
- While a marked card has keyboard focus the blue focus ring is drawn over the
  border, so the focused card looks blue, not black or white. Focus rings work
  as before, and the mark comes back when the focus leaves.
- The rule takes the project's cycles from the existing selector rather than
  finding them again. Cycles whose tasks are all finished are left out of that
  list, which is safe: none of their tasks could be marked anyway.
- The "(unblocked)" text for screen readers wasn't in the definition: without
  it the mark would be visual only.

### Follow-ups

- Nothing in the app explains what the border means (the Links panel is the
  only legend, and it was kept out of this task to stay clear of task
  lYS6xzps4wUj6NFJrL9vC). If the user wants one, it's a small addition.
