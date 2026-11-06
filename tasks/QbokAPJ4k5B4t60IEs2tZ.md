---
title: Show in the Graph's arrows whether a blocker is finished
version: 8
type: feature
status: in_progress
updatedAt: 2026-11-06T15:43:21.694Z
createdAt: 2026-11-06T11:28:25.799Z
summary: >-
  The Graph's arrows are gray in both themes, the line solid when the blocker
  it comes from is finished and dashed otherwise, placeholders included; the
  arrowhead is always solid. It's live and moves no card: the tasks a blocker
  blocks are now followed by id, since the project's task order follows
  updatedAt and finishing a task used to reorder them. Dashes never get below
  3 on, 2 off on screen, so lines stay dashed at 10%.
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

Done, PR open. Every arrow on the Graph is gray, its line solid out of a
finished blocker and dashed out of any other, and it updates live without
moving a card. `yarn lint` and `yarn test` pass. The status change was checked
through websocket messages, not a real task file (below, How it was checked).

### What was done

- A pure rule, `isEdgeCleared`, reads the status of the edge's `to`, the
  blocker: an edge runs from the task that lists a blocker to the blocker,
  whichever way the traversal followed it. A placeholder is never cleared.
- Lines and arrowheads moved from red to `system-gray`; only the line takes
  a dash pattern, so arrowheads stay solid.
- `edgeDashes(zoom)` gives the pattern: 6 on, 4 off at 100%, scaling with
  the drawing, never below 3 on, 2 off on screen.
- Fixed a card order bug that would have broken "no card moves" (below, Key
  findings).
- `AGENTS.md` describes the colour, the solid and dashed rule and the
  traversal's order, and no longer says the arrows are red.

### Key findings

- **Finishing a task moved cards.** With "What waits for it" on, the tasks
  a blocker blocks were followed in the project's task order, which is
  newest `updatedAt` first. Any status change sets `updatedAt`, so the task
  jumped to the front of its siblings and the cards swapped places. A test
  failed on this before the fix. They now go by id. Blockers followed down
  were never affected: they use the `blockedBy` list's order.
- Round line caps would have closed the gaps when zoomed out: each cap adds
  half the line's width to both ends of a dash, and at 10% the line is 10
  graph units wide. Visible lines now have butt caps, solid ones included.
  Hit areas keep their round caps and aren't dashed, so gaps react to the
  pointer.
- A line's path now starts at the arrowhead's base rather than ending
  there, so the dash pattern starts at the arrowhead and no gap can separate
  it from its line.
- A card can still change size if the eye button shows Status or Updated
  and the new text wraps. That's the card's content, not the layout, and
  the start's subtitle has neither.

### Decisions

- Dash sizes (6 on, 4 off; at least 3 on, 2 off on screen) are my choice,
  picked from screenshots at 100%, 25% and 10%.
- Ordered the blocked tasks by id rather than `createdAt`: ids are always
  unique, so there are no ties to settle. The order above a blocker can
  differ once from what it was.

### How it was checked

- Logic tests: the rule for every status, both traversal directions, chains,
  placeholders and a task listing itself; a graph and its layout staying the
  same with any one task finished; the dash pattern at every zoom step.
- One-off, not committed: the built web page in headless Chrome, against a
  throwaway fake server sending the websocket's messages. Confirmed for
  each arrow, by the cards at its ends: the colour in both themes, solid or
  dashed by the blocker, and a hover in a dashed line's gap lighting it; and
  live finish and reopen messages flipping the right arrows with every
  card's position unchanged. Dashes seen at 100%, 25% and 10%.
- **Not checked:** the path from a real task file through the real server
  and watcher, the Electron app, and clicks and drags on the canvas. A
  throwaway git repo for the real server was refused by the worktree guard,
  so the fake server stood in for it. That path isn't changed here, and the
  page got the same `task.changed` messages. The hit areas' handlers aren't
  changed either.

### Follow-ups

- At 10%, a straight hop between neighbouring rows is about 4 screen pixels
  long, so it shows one dash and one gap. It's still told apart from a solid
  line by the gap. Neighbouring tracks in a channel also nearly touch at
  that zoom, as they did before. Worth a look only if the user finds it hard
  to read.
