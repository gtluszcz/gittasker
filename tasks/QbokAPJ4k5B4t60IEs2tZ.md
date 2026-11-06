---
title: Show in the Graph's arrows whether a blocker is finished
version: 8
type: feature
status: in_progress
updatedAt: 2026-11-06T15:52:32.435Z
createdAt: 2026-11-06T11:28:25.799Z
summary: >-
  The Graph's arrows are all solid lines: prominent (the label colour, black in
  the light theme, white in the dark one) when the blocker they come from is
  finished, gray otherwise, placeholders included, with prominent drawn on top.
  Dashed lines were tried first and dropped after the user's review. It's live
  and moves no card: the tasks a blocker blocks are now followed by id, since
  the project's task order follows updatedAt and finishing a task used to
  reorder them.
areas: [web]
tags: [graph]
related: [PK60JGuYFi1TvovgozhHV, JFPPxuf4jwyVcbk8hF0Mt]
blockedBy: [lYS6xzps4wUj6NFJrL9vC]
pr: 62
---

## Definition

### Goal

The Graph is meant to feel like a tech tree in a game, that the user unblocks
as they progress. Arrows should show which links are already cleared and which
are still holding work back, without following each one to read a card.

### Context

- The Graph draws an arrow from each blocker to the task it blocks, its head
  at the blocked task. Blocking arrows are red today, a colour that set them
  apart from gray related links.
- Task lYS6xzps4wUj6NFJrL9vC took related links off the Graph, so nothing
  needs telling apart by colour any more.
- Task PK60JGuYFi1TvovgozhHV marks the cards of tasks that can be started now.

### User's decisions

- "Turn the color of the arrows to gray now, that we have no related tasks,
  the arrows coming out of unfinished tasks should be dashed and the ones
  coming out of finished solid."

### Behaviour

- Every arrow on the Graph is gray, its line and its head.
- An arrow comes out of the blocker and points at the task it blocks, so the
  blocker's status decides its line: solid when the blocker is `finished`,
  dashed otherwise (`backlog`, `to_do`, `in_progress`).
- An arrow from a placeholder (an id with no task, or a file that can't be
  read) is dashed, as that blocker can't be seen to be finished (my default).
- Arrowheads are always solid; only the line is dashed (my default).
- It's live: finishing a blocker turns its arrows solid, and reopening it
  turns them dashed, as the files change. The graph's layout doesn't change.
- Dashes stay readable at every zoom, including zoomed far out, and the lines
  keep their rounded corners.
- Hovering a line or a card, dimming, and clicks and drags on the canvas work
  as before. A dashed line reacts to the pointer along its whole length, gaps
  included.

### Out of scope

- Changing the routes of the lines, or the rows.
- Dimming or restyling cards.

### Docs

- `AGENTS.md` covers the arrows' colour and the solid and dashed rule, and no
  longer says blocking arrows are red.

### Done when

- In both themes, every arrow is gray, solid out of a finished blocker and
  dashed out of any other, including a placeholder.
- A status change in a task file updates its arrows live, and no card moves.
- The rule has logic tests.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

Done, PR open. After review, every arrow on the Graph is a solid line:
prominent (`label`) out of a finished blocker and gray out of any other. This
replaces the definition's gray, solid and dashed rule (below, Decisions). It
updates live without moving a card. `yarn lint` and `yarn test` pass. The
status change was checked through websocket messages, not a real task file
(below, How it was checked).

### What was done

- A pure rule, `isEdgeCleared`, reads the status of the edge's `to`, the
  blocker: an edge runs from the task that lists a blocker to the blocker,
  whichever way the traversal followed it. A placeholder is never cleared.
- Line and arrowhead are `label` when the edge is cleared and `system-gray`
  otherwise, instead of red.
- `clearedOnTop` draws the cleared edges last, so prominent lines cover gray
  ones where they overlap. The invisible hit areas follow the same order.
- Fixed a card order bug that would have broken "no card moves" (below, Key
  findings).
- `AGENTS.md` describes the colours and the traversal's order, and no longer
  says the arrows are red.
- Review round 1: removed what only existed for dashes: `edgeDashes` and its
  tests, the butt caps (lines have round caps again), and the line's path
  starting at the arrowhead's base. The edge path code is back as it was
  before this task.

### Key findings

- **Finishing a task moved cards.** With "What waits for it" on, the tasks
  a blocker blocks were followed in the project's task order, which is
  newest `updatedAt` first. Any status change sets `updatedAt`, so the task
  jumped to the front of its siblings and the cards swapped places. A test
  failed on this before the fix. They now go by id. Blockers followed down
  were never affected: they use the `blockedBy` list's order.
- Outdated, from the dashed version, in case dashes ever come back: round
  line caps close the gaps when zoomed out, since each cap adds half the
  line's width to both ends of a dash, and at 10% the line is 10 graph units
  wide. A straight hop between neighbouring rows is only about 4 screen
  pixels long at 10%, so it shows one dash and one gap at best.
- A card can still change size if the eye button shows Status or Updated
  and the new text wraps. That's the card's content, not the layout, and
  the start's subtitle has neither.

### Decisions

- **The user's review of PR 62:** "I was wrong, the dashed lines don't look
  good, I suggest grey lines instead of dark and prominent instead of solid".
  This overrides the definition's gray, solid and dashed rule, which is left
  as written. As the orchestrator read it: nothing is dashed, an arrow out of
  a blocker that isn't finished (a placeholder too) is `system-gray`, and one
  out of a finished blocker is `label`, the colour of an unblocked card's
  border, line and head.
- Where lines overlap, prominent is drawn over gray (the orchestrator's
  default).
- The line width stays as it was: the colour alone reads clearly in both
  themes at 100%, 25% and 10%.
- Ordered the blocked tasks by id rather than `createdAt`: ids are always
  unique, so there are no ties to settle. The order above a blocker can
  differ once from what it was.

### How it was checked

- Logic tests: the rule for every status, both traversal directions, chains,
  placeholders and a task listing itself; cleared edges drawn last; a graph
  and its layout staying the same with any one task finished.
- One-off, not committed: the built web page in headless Chrome, against a
  throwaway fake server sending the websocket's messages. Confirmed for each
  arrow, by the cards at its ends: the colour of its line and head in both
  themes, nothing dashed, prominent lines drawn after gray ones, a hover on a
  line dimming the others, and live finish and reopen messages changing the
  right arrows' colour with every card's position unchanged. Looked at
  screenshots at 100% in both themes, and at 25% and 10%.
- **Not checked:** the path from a real task file through the real server
  and watcher, the Electron app, and clicks and drags on the canvas. A
  throwaway git repo for the real server was refused by the worktree guard,
  so the fake server stood in for it. That path isn't changed here, and the
  page got the same `task.changed` messages. The hit areas' handlers aren't
  changed either.

### Follow-ups

- Neighbouring tracks in a channel nearly touch at 10%, as they did before
  this task. Worth a look only if the user finds it hard to read.
