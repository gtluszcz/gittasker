---
title: Tint finished tasks green in the Graph
version: 8
type: feature
status: in_progress
updatedAt: 2026-11-06T16:01:03.057Z
createdAt: 2026-11-06T11:28:25.799Z
summary: >-
  The Graph's finished tasks get a subtle green tint on their cards, in both
  themes, and every arrow is gray whatever its blocker's status. Dashed and then
  prominent arrows were tried and dropped after the user's reviews. It's live
  and moves no card: the tasks a blocker blocks are now followed by id, since
  the project's task order follows updatedAt and finishing a task used to
  reorder them. The board's cards don't change.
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

Done, PR open. After two rounds of review, every arrow on the Graph is gray
whatever its blocker's status, and finished tasks' cards have a subtle green
tint. This replaces the definition's rule for the arrows (below, Decisions),
and the definition is left as written. It updates live without moving a card.
`yarn lint` and `yarn test` pass. The status change was checked through
websocket messages, not a real task file (below, How it was checked).

### What was done

- Every line and arrowhead is `system-gray` instead of red.
- A finished task's card in the Graph has a green tint, by a pure rule,
  `isTintedInGraph`. Only the Graph asks for it, so the board's cards don't
  change, and placeholders aren't tasks, so they're never tinted.
- Screen readers get "(finished)" in the card's name, like "(unblocked)",
  since the tint alone wouldn't reach them.
- Fixed a card order bug that would have broken "no card moves" (below, Key
  findings).
- `AGENTS.md` describes the gray arrows, the tint and the traversal's order.
- Earlier versions, all gone: arrows dashed or solid by their blocker's status
  (`edgeDashes`, butt caps, the line's path reversed), then gray or prominent
  (`isEdgeCleared`, `clearedOnTop`). The edge drawing is as it was before this
  task, but for the colour.

### Key findings

- **Finishing a task moved cards.** With "What waits for it" on, the tasks
  a blocker blocks were followed in the project's task order, which is
  newest `updatedAt` first. Any status change sets `updatedAt`, so the task
  jumped to the front of its siblings and the cards swapped places. A test
  failed on this before the fix. They now go by id. Blockers followed down
  were never affected: they use the `blockedBy` list's order.
- The tint has to be an opaque colour. A translucent green over the card
  would let the arrows behind it show through, since cards are drawn over the
  lines. So it's a mix of green and the card's own background, which replaces
  that background, and the hover and pressed tints still go over it.
- Outdated, from the dashed version, in case dashes ever come back: round
  line caps close the gaps when zoomed out, since each cap adds half the
  line's width to both ends of a dash, and at 10% the line is 10 graph units
  wide. A straight hop between neighbouring rows is only about 4 screen
  pixels long at 10%, so it shows one dash and one gap at best.
- A card can still change size if the eye button shows Status or Updated
  and the new text wraps. That's the card's content, not the layout, and
  the start's subtitle has neither.

### Decisions

- **The user's latest review of PR 62:** "you know what the arrows should stay
  gray always, but done cards could get a green tint". This overrides the
  definition and the review before it, and the definition is left as written.
  It also reverses the user's earlier "finished tasks are displayed just as
  all the others".
- **How strong the tint is:** 10% `system-green` mixed into the card's
  background, the one percentage in the tint's class. The user, watching 22%
  in dev: "the green needs to be subtle, more subtle than this".
- The tint is only in the Graph (the orchestrator's default), like the
  unblocked border.
- The review before it, now replaced: "I was wrong, the dashed lines don't
  look good, I suggest grey lines instead of dark and prominent instead of
  solid".
- Ordered the blocked tasks by id rather than `createdAt`: ids are always
  unique, so there are no ties to settle. The order above a blocker can
  differ once from what it was.

### How it was checked

- Logic tests: the tint's rule for every status (a finished task never being
  unblocked was already tested); a graph and its layout staying the same with
  any one task finished.
- One-off, not committed: the built web page in headless Chrome, against a
  throwaway fake server sending the websocket's messages. Confirmed in both
  themes: only finished tasks' cards are tinted, not a placeholder or a task
  with the unblocked border, and every arrow is the same gray. On a tinted
  card: the hover and pressed tints, the other cards dimming, a click opening
  the dialog, the focus coming back when it closes, and Shift+click making it
  the root. Live finish and reopen messages changed the tint and the border
  with every card's position and size unchanged. Looked at screenshots at
  100% in both themes and at 25%.
- **Not checked:** the path from a real task file through the real server
  and watcher, the Electron app, drags on the canvas, and a tinted card's focus
  ring (the focus came back to it, but no screenshot shows the ring). A
  throwaway git repo for the real server was refused by the worktree guard,
  so the fake server stood in for it. That path isn't changed here, and the
  page got the same `task.changed` messages.
