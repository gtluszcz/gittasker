---
title: Focus the Graph on blockers, with a depth up and down
version: 8
type: feature
status: finished
updatedAt: 2026-11-06T11:37:08.489Z
createdAt: 2026-11-06T11:17:28.210Z
summary: >-
  The Graph follows and draws only blockedBy links. The Links control became
  Blockers, two depths (What it waits for, What waits for it; Off, 1, 2, 3 or
  All, starting at All and Off), each path going one way from the root.
  Direction, both checkboxes, the related edges and their code are gone, and
  version 3 of the saved dashboard setup sends a Graph pane's old link settings
  back to the start, keeping the rest of the pane.
areas: [web]
tags: [graph]
related: [PK60JGuYFi1TvovgozhHV, 0yGEIbgcWGX35JYwEUY0x, Qp1uxuDd7eIfVjAQmbcHJ]
blockedBy: []
pr: 61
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

## Report

### Summary

Finished. The Graph is now only the blocking tree: a pane picks how many steps
to follow down (what the root waits for) and up (what waits for it), and
related tasks no longer appear in it. Saved dashboards open through a new
version of the setup.

### What was done

- The traversal follows `blockedBy` only, with one depth per way, and a path
  from the root never turns. Rows still go through the same blocker placement,
  which is unchanged apart from comments and dropping its filter on the link
  kind.
- The Links control became Blockers: a button named "Blockers" with the count
  of changed depths and a tooltip spelling them out, and a panel with "What it
  waits for" and "What waits for it" under "Steps from the root task", each
  Off, 1, 2, 3 or All, then Reset. It keeps its compact forms in a narrow pane.
- Removed from the Graph: Direction, both checkboxes, the legend lines, the
  kind on an edge, gray lines, drawing two-way related links as one, and
  arrowheads at any place but the blocked task. Task files and the task dialog
  keep `related`.
- Version 3 of the saved setup replaces a Graph pane's `links` with `blockers`.
  Its migration resets them to Down All and Up Off in every pane of every
  profile, and keeps the root, card subtitle, pan, zoom and history. The
  screen and profile schemas are now built from the pane schema, so versions
  2 and 3 share them.
- The empty pane's hint and `AGENTS.md` describe the new panel and rules.
- Rebased onto PR #60 (the border on unblocked cards). The two overlapped on
  one line of the Graph view and one line of the docs.

### Key findings

- Rows and order are unchanged, not just believed to be: a throwaway comparison
  of the old traversal against the new one on 400 random graphs (cycles,
  cancelled tasks and missing ids included, every root) gave the same nodes,
  rows and edges, in the same order, in all 38,550 cases. That covers down only,
  up only and equal depths both ways, which is all the old code could express.
  Different depths both ways have no old equivalent; the brute force test covers
  those.
- `settleRows` keeps its `onlyAbove` input and its seeding of tasks at or below
  the root's row. Both look redundant with one kind of link, but they still
  decide the side of a task when a cycle through the root is cut short, so they
  stayed.
- One-off check in headless Chrome against a scratch repo, with a real version
  2 setup in storage: 29 checks passed. It opened with its root, zoom and
  history, wrote nothing until a change, then saved as version 3; each depth
  showed exactly its steps; the root's card didn't move when a depth changed;
  both Off showed the root alone; Reset, a reload, the dialog's related task,
  Shift+click and the one-line narrow row all worked, with no page errors. This
  ran before the rebase. After it, `yarn lint --force`, `yarn test --force` and
  a production build passed, but the border and the depths haven't been seen
  together in a browser.
- The Electron build wasn't run: the check used the browser build, so the
  desktop host's reading of a version 2 file is covered by the shared parser and
  its tests only.

### Decisions

- The legend lines went with the second kind of link: with one kind they
  distinguish nothing. Removing them also left arrowheads with one place to go,
  so the option for other ends went too.
- The saved field is `blockers`, and the old names went with the control
  (Blockers control, `graphBlockers`), since a new version was needed anyway.
- The panel's caption is "Steps from the root task", so "it" in the two labels
  has something to refer to, and the steps read as moves through a tech tree.
  The empty pane's hint says "what it waits for" in the same words.
- The panel lists Down before Up, as the definition does, not in the graph's
  top to bottom order, since Down is the one that's on at the start.
- The migration's value is a fixed constant rather than the current start, like
  the task files' migrations, so a later change of the start can't change what
  an old setup becomes. A test checks that it's the start today.

### Follow-ups

- With Up turned on, the root stays where it is as the definition asks, so
  with the root near the top the new rows land above the view, and only a line
  shows until the pane is scrolled. Worth a look: it may read as nothing having
  happened. Keeping the root still and showing the new rows would need the
  view to move, so it's the user's call.
- Links between the two sides, or past a depth, aren't drawn even between shown
  tasks (a task above the root that also waits for one of the root's blockers).
  That's the one-way rule as it stood with "Keep each path's direction", but in
  a tech tree a missing line could mislead.
