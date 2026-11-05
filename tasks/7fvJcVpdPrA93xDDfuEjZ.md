---
title: Fix scrolling down a horizontal board taller than its pane
version: 8
type: fix
status: in_progress
updatedAt: 2026-11-05T19:42:02.131Z
createdAt: 2026-11-05T19:41:02.392Z
summary: >-
  In the horizontal board layout, a column with more cards than fit the
  pane's height is cut off at the pane's bottom and the pane can't be
  scrolled down, so some tasks can't be seen. The board must scroll down
  to show every card.
areas: [web]
tags: [board]
related: [8oMcRiXyA0FWX9FnFEoi1, ZgOxmWCUqcGOgzpjaWDtK, wkSsgh5zllCPz63davoV1]
blockedBy: []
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
