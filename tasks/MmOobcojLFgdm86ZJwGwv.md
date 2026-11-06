---
title: Warn about blockedBy cycles in the Graph
version: 8
type: feature
status: finished
updatedAt: 2026-11-06T10:11:09.997Z
createdAt: 2026-11-06T09:45:10.025Z
summary: >-
  A Graph pane shows a red band above the canvas when a task on its graph is
  in a blockedBy cycle, saying the tasks can never be finished and listing
  each one's full id, which copies, and title. Cycles come from all the
  project's tasks, live, so Links settings can't hide one; tangled loops are
  one group, cancelled tasks don't count, and all-finished cycles get none.
areas: [web]
tags: [graph]
related: [h4ByUELIYc0AyrpNtAy2g, a1YddpI18kVoJnIweIRyO, Q7fpNKsloPPLAf91IQPz5, WpBQQdxSvl0W73sGjypOG]
blockedBy: []
pr: 59
---

## Definition

### Goal

A `blockedBy` cycle is a mistake by whoever wrote the tasks: every task in
it waits for another that waits for it, so none can be finished. Nothing
points this out today. The Graph view should, with the ids needed to fix it.

### Context

- `blockedBy` lists the tasks that must be `finished` before a task can be
  worked on. The parser can't check for cycles, since one file can't see the
  others, and the skills tell task authors never to make one
  (a1YddpI18kVoJnIweIRyO).
- Today the Graph draws a cycle's links without saying anything, and a
  reader has to notice it from the lines. Task Q7fpNKsloPPLAf91IQPz5 lets a
  cycle break the rule that blockers sit below what they block, so its lines
  can run the wrong way.
- Neither gittasker's nor fishkey's tasks have a cycle today.

### User's decisions

- "The graph view should warn about cycles in blockedBy."
- "If there is a cycle it should not be possible to finish the tasks. So
  this is a situation that should not happen, but can if the task creator
  does a mistake."
- The warning lists which task ids are included in the cycle.

### Behaviour

- A Graph pane shows a warning when a task it shows is in a `blockedBy`
  cycle: tasks that block each other, directly or through other tasks. A
  task listing itself in `blockedBy` is a cycle of one.
- The warning says these tasks can never be finished, and lists every task
  in the cycle: its full id, which can be copied like ids elsewhere, and its
  title (my default).
- The cycle is found from all the project's tasks, not only the links on
  screen, so narrowing the Links settings can't hide it, and tasks of the
  cycle that aren't shown are listed too (my default).
- Several separate cycles are listed separately. Tasks tangled in more than
  one loop are listed once, as one group (my default).
- Cancelled tasks don't count, since the Graph leaves them out altogether
  (WpBQQdxSvl0W73sGjypOG): a loop through a cancelled task isn't a cycle.
- A cycle whose tasks are all `finished` gets no warning, since nothing is
  stuck on it any more. A cycle with any open task does (my default).
- With no root picked, or a root that's gone or unreadable, no warning is
  shown (my default). A cycle that shares no task with the graph on screen
  gets none either: the warning is about what the pane shows.
- An id with no task, or whose file can't be read, can't be part of a
  cycle, since its links aren't known.
- The warning is live: it appears and goes as the task files change.
- It sits in the pane above the canvas, in the app's warning colour, and
  doesn't cover the graph. It stays readable in a pane at its minimum size;
  a long list scrolls or folds rather than taking the whole pane (my
  default).
- Unchanged: which tasks and links the Graph shows and where, the Board, and
  how task files are read. A cycle never stops anything from opening.

### Out of scope

- Warnings on the Board or the task dialog.
- Stopping an agent from writing a cycle, or fixing one automatically.

### Docs

- AGENTS.md's Graph section says what the warning covers.

### Done when

- With a cycle of two or more tasks, and with a task listing itself, a Graph
  pane showing one of them warns and lists the cycle's task ids.
- The warning stays when the Links settings hide part of the cycle.
- It goes when the cycle is fixed in the task files, all its tasks are
  finished, or one of them is cancelled, without a reload.
- A graph with no cycle shows no warning.
- Finding cycles has tests, including separate cycles, tangled ones and
  statuses; `yarn lint` and `yarn test` pass.

## Report

### Summary

A Graph pane now shows a red band above the canvas when a task on its graph
is in a `blockedBy` cycle, saying the tasks can never be finished and listing
each one's full id (click to copy) and title. Cycles are found from all the
project's tasks, so the Links settings can't hide one, and the band is live.

### What was done

- Finding cycles is a pure, tested module: strongly connected components over
  the non-cancelled tasks' `blockedBy`, so tangled loops are one group and a
  task listing itself is a cycle of one. A cycle with only finished tasks is
  dropped; one with any open task stays, its finished tasks listed.
- A memoized project selector runs it once per change to the tasks, shared by
  every pane, so it never runs on a render, zoom or hover.
- Which cycles a pane warns about is one function, `cyclesToWarnAbout`. The
  band is drawn outside the graph's empty state, so changing the default (no
  warning for a cycle sharing no task with the graph, or with no root) takes
  only a change to that function.
- The band sits in a column with the canvas and takes its room from it, at
  most 3/5 of the pane's content and 12rem. The list scrolls inside that, and
  a chevron folds it away.
- AGENTS.md's Graph section covers the warning.

### Key findings

- The search uses its own stack rather than recursion, so a very long chain
  can't overflow the call stack; a test runs 200,000 tasks, in a loop and not.
- The canvas needed no change: it already re-applies the pan when its size
  changes. Folding the list keeps the root 24px from the view's top.

### Decisions

- **Red, not orange:** the app has no token named for warnings. Unreadable
  files, connection failures and other alarms are all `system-red`, and orange
  text is hard to read on the light background; `blockedBy` edges are red too.
- **No icon:** none exists for a warning, the band's colour and text are
  enough, and the width matters at the minimum pane size.
- **Short message** ("Cycle: these tasks can never be finished"): a longer one
  wrapped at 288px and left room for one row of tasks; this one leaves two. A
  task listing itself has a longer message, which wraps, since it has one row.
- **Fold state** is the component's own, never in the pane's state, so a split
  or a reload starts with the list open.
- **Cancelled tasks use the Graph's own rule:** WpBQQdxSvl0W73sGjypOG landed
  while this was in review with `isInGraph`, so finding cycles calls it rather
  than keeping a copy, and the two can't drift apart. A cancelled root has no
  graph, so it gets no warning.
- **Tasks in board order** (newest first), like the combobox, not in loop
  order, so a cycle's rows can move when one of its tasks is edited.

### Testing

- `yarn lint` and `yarn test` pass.
- 34 assertions passed, on the code merged with main, in a real browser build (Playwright's headless
  Chromium) against made-up tasks in a scratch git repo, with its own server,
  data folder and browser profile: no root, no cycle, a three-task loop, a
  graph that only reaches a loop, a self-listing task, two loops, a 20-task
  loop that scrolls, Links off, an unreadable, a deleted and a cancelled root,
  folding, a
  split and a pane measured at 288x160. Dark mode was checked by eye.
- Live, with no reload: the warning went when a task was cancelled, all were
  finished, the cycle was fixed or a file became unreadable, and came back
  when each was undone, each within about 60ms of polling.
- **Not verified:** the copy itself. Headless Chromium refused the clipboard,
  so the click showed "Couldn't copy" (without opening the dialog). It's the
  same `CopyId` as on cards. The Electron app wasn't run.

### Follow-ups

- Workers share one scratchpad folder, so one worker's `repo` or `data` can be
  taken for another's, which happened here (the final message to the
  orchestrator has the details). A subfolder per task avoids it.
