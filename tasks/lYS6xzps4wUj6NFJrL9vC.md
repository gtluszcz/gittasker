---
title: Focus the Graph on blockers, with a depth up and down
version: 8
type: feature
status: to_do
updatedAt: 2026-11-06T11:19:22.338Z
createdAt: 2026-11-06T11:17:28.210Z
summary: >-
  The Graph shows only blocking links, and the Links panel becomes two depths,
  how far to follow blockers down from the root and how far up. Related links
  leave the Graph, and the Direction control and both checkboxes go.
areas: [web]
tags: [graph]
related: [PK60JGuYFi1TvovgozhHV, 0yGEIbgcWGX35JYwEUY0x, Qp1uxuDd7eIfVjAQmbcHJ]
blockedBy: []
---

## Definition

### Goal

The user is mostly concerned with blockages and wants the Graph to show them
simply: pick a root and decide how much of the blocking tree to see below and
above it. Everything else the Links panel offers today goes.

### Context

- Today the Links panel has a Direction, a depth per link kind (Blocked by,
  Related), and two checkboxes, "Consecutive links of one kind" and "Keep
  each path's direction". The pane starts with what each task lists, Blocked
  by All, Related 1 and both checkboxes on (tasks 0yGEIbgcWGX35JYwEUY0x and
  Qp1uxuDd7eIfVjAQmbcHJ).
- With only one kind of link, "Consecutive links" has nothing left to do.
- "Keep each path's direction" off lets a path turn, down to a blocker and
  back up to that blocker's other dependents. That shows tasks that neither
  block the root nor wait for it, so with depths up and down it isn't needed.

### User's decisions

- "I think I'd like to decide how much blocked tasks I want to see down and
  up the tree."
- "Related tasks can disappear from the tree for now, I'm mostly concerned
  with blockages."
- On the checkboxes: "are they even needed?" They go, unless the user says
  otherwise when reviewing this definition (my recommendation).

### Behaviour

- The Graph follows and draws `blockedBy` links only. No related task or
  related line appears, in any setting.
- The task dialog still lists a task's related tasks, and task files keep
  `related`. Only the Graph stops showing them.
- The panel has two depth controls, each Off, 1, 2, 3 or All:
  - Down, what the root waits for: its blockers, their blockers and so on.
  - Up, what waits for the root: the tasks it blocks, the tasks they block
    and so on.
- A path from the root only goes one way, so a task that neither blocks the
  root nor waits for it is never shown, as with "Keep each path's direction"
  on today.
- The pane starts with Down All and Up Off, the same blockers it shows today
  (my default). With both Off it shows the root alone.
- Direction and both checkboxes are gone. The depth controls keep the panel's
  look, and the panel keeps Reset.
- The button is named "Blockers" and still says how many settings differ from
  the start, with a tooltip spelling them out (my default). It keeps its
  compact forms in a narrow pane.
- The controls are worded so that Down and Up are plain to someone who hasn't
  read this ("What it waits for", "What waits for it"; my default).
- Blockers stay in rows below the tasks they block, and the arrows, cycle
  warning, cancelled tasks, hover, zoom, pan, root history and Shift+click
  work as before.
- Saved dashboards keep working: a saved Graph pane keeps its root, card
  subtitle choice, pan, zoom and history, and its link settings go back to
  the start (my default). This needs a new version of the saved setup, with
  its migration.

### Out of scope

- Changing which row a task goes in, or how lines are routed.
- Removing `related` from task files or the task dialog.

### Docs

- `AGENTS.md` describes the new panel and the rules, and code and docs for
  what's removed are gone, not left behind.

### Done when

- No setting shows a related task or line, and the dialog still lists them.
- Down and Up each show exactly as many steps as chosen, and every change
  redraws the graph at once with the root staying where it is.
- Setups saved by the current version open, with their other pane settings
  kept.
- Logic tests cover the depths, the one-way paths and the migration.
- `yarn lint` and `yarn test` pass.
