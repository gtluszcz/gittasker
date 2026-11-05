---
title: Fix scrolling down a horizontal board taller than its pane
version: 8
type: fix
status: finished
updatedAt: 2026-11-05T19:47:16.134Z
createdAt: 2026-11-05T19:41:02.392Z
summary: >-
  Fixed: the horizontal board now grows as tall as its tallest column (at
  least the rest of the pane) and the pane scrolls it down as a whole,
  instead of flex shrinking the board to the pane so its clipping columns
  cut off the cards that didn't fit. Broken since the pane screen (PR
  #41); sideways scrolling, Day columns starting at the right end, column
  animation and the vertical layout unchanged.
areas: [web]
tags: [board]
related: [8oMcRiXyA0FWX9FnFEoi1, ZgOxmWCUqcGOgzpjaWDtK, wkSsgh5zllCPz63davoV1]
blockedBy: []
pr: 54
---

## Definition

### Goal

Every card on a board must be reachable. Today, in the horizontal layout,
the cards of a tall column that don't fit the pane are cut off and can't
be scrolled to.

### Context

- The user's report: a board pane (Columns: Status, Sections: Day,
  horizontal layout) stacked above a Graph pane. The Finished column says
  13 tasks, but only 8 cards are visible; the column is cut off at the
  pane's bottom edge, and scrolling down does nothing. "In such situation
  the board should be vertically scrollable but it's not, there are tasks
  in the finished column that I can't see."
- The vertical layout scrolls down as expected (the pane scrolls).
- The board's horizontal layout scrolls sideways when the columns don't
  fit the width; the project page has been split into panes
  (ZgOxmWCUqcGOgzpjaWDtK) and columns open and close with an animation
  (8oMcRiXyA0FWX9FnFEoi1). It isn't known which change broke scrolling
  down; finding that out is part of the task.

### Behaviour

- In the horizontal layout, when the tallest column is taller than the
  pane, the board scrolls down so the last card of every column can be
  reached, with the board's usual 16px of room below it. My default: the
  board scrolls down as a whole (all columns together, the toolbar staying
  put above it), as the vertical layout does; not each column on its own.
- This holds at any pane size, in a pane that's split or not, with any
  columns and sections fields, with filters, and with some columns
  closed. A closed column's strip stays as it is.
- Unchanged: sideways scrolling when the columns don't fit the width
  (trackpad, wheel, scrollbar), the board starting scrolled to the right
  end for timeline-like columns (Day), the open/close animation of
  columns, the vertical layout, the broken-files strip and the
  "No tasks match the filters" / "No tasks yet" states.
- A short board (shorter than the pane) doesn't scroll and looks as
  before.

### Done when

- In a short pane (e.g. split stacked) with the horizontal layout, every
  card of a column with more cards than fit can be scrolled to, in this
  repo's project with Columns: Status.
- Sideways scrolling and the right-end start for Day columns still work.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

Fixed. The horizontal board now grows as tall as its tallest column
(at least the rest of the pane), and the pane scrolls it down as a
whole, all columns together, with the toolbar staying put above it.
The board itself still scrolls sideways. One class change in the
board view, plus a line in `AGENTS.md`.

### What was done

- The horizontal board is no longer allowed to shrink to the pane's
  height: it grows from its content's height (`shrink-0 grow` instead of
  `flex-1`), keeping its 16rem minimum and still filling a pane taller
  than its columns, so closed columns' strips reach the pane's bottom as
  before.
- `AGENTS.md` (Board view) says how the horizontal board scrolls down.

### Key findings

- **Cause:** the board view's pane scroller is a flex column with the
  pane's fixed height and `overflow-y: auto`. The horizontal board in it
  was `flex: 1 1 0%` and `overflow-x: auto`, which makes it a scroll
  container in both directions, so its automatic minimum height is 0 and
  flex shrank it to the space left in the pane. Each column (`section`)
  is `overflow: hidden` (for the width animation) and stretched to the
  board's height, so a tall column clipped its own cards: the board had
  nothing to scroll (its content was exactly its height), and the pane
  had nothing to scroll either. The lead was right.
- **When it broke:** with the pane screen (task ZgOxmWCUqcGOgzpjaWDtK,
  PR #41, commit 4714105). Before it, the board lived on a page that was
  `min-h-screen`, an indefinite height, so `flex-1` resolved to the
  board's content height and the window scrolled. Inside a pane the
  height became definite and the board started shrinking. It affected
  any pane, split or not, whenever a column was taller than the pane.
  The column animation task (8oMcRiXyA0FWX9FnFEoi1) didn't cause it: the
  columns' `overflow-hidden` is older and only clips what the shrunk
  board gives it.

### Checks in the real app

Standalone server on port 3100 with a scratch data folder (port 3000
was taken by the packaged app) and the browser build, this repo's
project, driven with headless Chrome over the DevTools protocol:

- Status columns, Day sections, pane split stacked (276px of board
  height): the Finished column (57 cards) scrolls down to its last card
  with 16px below it; the board itself has no vertical scrolling. With
  the old class, the same column was cut at the pane's bottom (480px
  shown of 4770px) and the pane couldn't scroll; reproduced by swapping
  the class back in the page.
- A wheel down over the cards scrolls the pane, a sideways wheel scrolls
  the board (at 700px wide, where Status columns overflow sideways).
- Columns: Day at 700px: starts at the right end (scrollLeft 404 of
  404).
- Closing a column: its 34px strip reaches the board's bottom (the full
  tall board); the other columns stay reachable.
- A short board (6000px-tall window) fills the pane with no scrolling,
  as before.
- Vertical layout: unchanged, the pane scrolls down.
- `yarn lint` and `yarn test` pass.

### Decisions

- The board scrolls down as a whole inside the pane (the orchestrator's
  default), not each column on its own.
- Left the board's vertical overflow as is (`auto`, implied by
  `overflow-x: auto`) rather than `hidden`: the board's height now equals
  its content, so it never scrolls down itself, and if something ever
  made it shorter again, cards would scroll there instead of being
  silently cut off.
