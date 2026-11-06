---
title: Mark finished and unblocked tasks with a glow in the Graph
version: 8
type: feature
status: finished
updatedAt: 2026-11-06T16:17:59.358Z
createdAt: 2026-11-06T11:28:25.799Z
summary: >-
  In the Graph, a finished task's card has a soft green glow and an unblocked
  one a soft blue glow, in place of the unblocked border, and arrows out of a
  finished blocker are solid green, all others solid gray, with green drawn on
  top. Dashed lines, black or white lines, a green card tint and borders were
  tried and dropped after the user's reviews. It's live and moves no card: the
  tasks a blocker blocks are now followed by id, since the project's task order
  follows updatedAt and finishing a task used to reorder them. The board's cards
  don't change.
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

Done, PR open. After several rounds of review, arrows on the Graph are solid
green out of a finished blocker and solid gray out of any other, a finished
task's card has a green glow and an unblocked one a blue glow. This replaces
the definition's rule (below, Decisions), and the definition is left as
written. It updates live without moving a card. `yarn lint` and `yarn test`
pass. The status change was checked
through websocket messages, not a real task file (below, How it was checked).

### What was done

- A pure rule, `isEdgeCleared`, reads the status of the edge's `to`, the
  blocker: an edge runs from the task that lists a blocker to the blocker,
  whichever way the traversal followed it. A placeholder is never cleared.
- Line and head are `system-green` when the edge is cleared and `system-gray`
  otherwise, instead of red. `clearedOnTop` draws the green edges last, and the
  invisible hit areas follow the same order.
- The unblocked border became a soft glow outside the card, `system-blue`, and
  a finished card has the same in `system-green`: `TaskCard` takes one `mark`,
  `unblocked` or `finished`, chosen by a pure rule, `graphCardMark`. Only the
  Graph passes one, so the board's cards don't change.
- The glow's size is one pair of values, `CARD_GLOW`, with a least on screen,
  `CARD_GLOW_MIN`, and `cardGlow(zoom)` in place of the border's width.
- Screen readers get "(finished)" in the card's name, like "(unblocked)".
- Fixed a card order bug that would have broken "no card moves" (below, Key
  findings).
- `AGENTS.md` describes the green links, the glows and the traversal's order.
- Earlier versions, all gone: dashed lines (`edgeDashes`, butt caps, the
  line's path reversed), black or white lines, gray lines only, a green card
  tint and green and blue borders. The edge path code is as it is on `main`.

### Key findings

- **Finishing a task moved cards.** With "What waits for it" on, the tasks
  a blocker blocks were followed in the project's task order, which is
  newest `updatedAt` first. Any status change sets `updatedAt`, so the task
  jumped to the front of its siblings and the cards swapped places. A test
  failed on this before the fix. They now go by id. Blockers followed down
  were never affected: they use the `blockedBy` list's order.
- **A shadow on the card would hide arrowheads.** Cards are drawn over the
  lines, so a card's own shadow paints over the arrowheads on its edge, and a
  green head would vanish into a green glow. So the glow is on a layer of its
  own with a negative `z-index`, under the lines and every card, which also
  means it can't tint a neighbouring card. The drawing needs `isolate` for it:
  at exactly 100% it has no transform, so the layer would otherwise fall
  behind the pane's background.
- A blue border would have looked like the blue focus ring, which is the same
  width and colour. Shadows removed the question: the ring is a sharp line
  inside a soft glow.
- Outdated, from the tint, in case it ever comes back: it has to be an opaque
  colour, since a translucent green would let the arrows behind the card show
  through.
- Outdated, from the dashed version, in case dashes ever come back: round
  line caps close the gaps when zoomed out, since each cap adds half the
  line's width to both ends of a dash, and at 10% the line is 10 graph units
  wide. A straight hop between neighbouring rows is only about 4 screen
  pixels long at 10%, so it shows one dash and one gap at best.
- A card can still change size if the eye button shows Status or Updated
  and the new text wraps. That's the card's content, not the layout, and
  the start's subtitle has neither.

### Decisions

- **The user's latest review of PR 62:** "make the white border blue", then
  "okay, I know how to fix this: change borders for shadows". As the
  orchestrator read it: neither mark is a border any more; unblocked cards get
  a soft blue shadow and finished cards a soft green one, outside the card,
  like a glow around a tech tree node.
- **The glow's values:** blur 14px and spread 2px at 100%, no offset, chosen
  from captures in both themes. It reaches 16px, half the gap between cards.
  The least on screen is blur 2 and spread 1, which keeps it short of the next
  card at 10%, where that gap is 3.2 screen pixels. Both are in `CARD_GLOW` and
  `CARD_GLOW_MIN`.
- **The arrows, from the review before:** "okay the dashed lines stay gray the
  solid lines become green, the finished tasks get green border, but stay in
  their original color". Then a correction, as that first read as bringing
  dashes back: "no no, out of the blocker arrow is gray solid". So dashes stay
  dropped: an arrow out of a blocker that isn't finished, or a placeholder, is
  solid gray, and one out of a finished blocker is solid green. This overrides
  the definition and the reviews before it, and the definition is left as
  written. It also reverses the user's earlier "finished tasks are displayed
  just as all the others".
- Where lines overlap, green is drawn over gray (the orchestrator's default).
- The glows are only in the Graph.
- The reviews before it, now replaced, newest first: the tint at 22% ("the
  green needs to be subtle, more subtle than this"), then at any strength; "you
  know what the arrows should stay gray always, but done cards could get a
  green tint"; "I was wrong, the dashed lines don't look good, I suggest grey
  lines instead of dark and prominent instead of solid".
- Ordered the blocked tasks by id rather than `createdAt`: ids are always
  unique, so there are no ties to settle. The order above a blocker can
  differ once from what it was.

### How it was checked

- Logic tests: `isEdgeCleared` for every status, both traversal directions,
  chains, placeholders and a task listing itself; green edges drawn last;
  `graphCardMark` for every status, a card having one mark at most; `cardGlow`
  never below the least on screen and short of the next card at every zoom; a
  graph and its layout staying the same with any one task finished.
- One-off, not committed: the built web page in headless Chrome, against a
  throwaway fake server sending the websocket's messages.
- With the borders, for each arrow by the cards at its ends, in both themes:
  green or gray by its blocker, line and head, nothing dashed, green drawn
  after gray; live finish and reopen messages changing the arrow out of the
  card. On a marked card: the hover and pressed tints, a click opening the
  dialog, the focus coming back, and Shift+click making it the root. Those
  parts of the code didn't change with the glows, so they weren't repeated.
- With the glows, in both themes: only finished and unblocked cards have one,
  their backgrounds unchanged, no placeholder. Arrowheads stay on top of the
  glow, also a green head on a green glow. Hovering dims a marked card, its
  glow fading with it. A focused card's ring is a sharp line inside the glow,
  on blue and green alike. Live finish and reopen messages changed the glow
  with every card's position and size unchanged. Looked at screenshots at 100%
  in both themes and at 25%, and a capture of the 10% drawing.
- **Not checked:** the path from a real task file through the real server
  and watcher, the Electron app, and drags on the canvas. A
  throwaway git repo for the real server was refused by the worktree guard,
  so the fake server stood in for it. That path isn't changed here, and the
  page got the same `task.changed` messages.
