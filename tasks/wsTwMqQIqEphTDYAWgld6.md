---
title: Keep a narrow pane's board controls on one line
version: 8
type: feature
status: in_progress
updatedAt: 2026-11-05T12:19:16.183Z
createdAt: 2026-11-05T12:14:31.924Z
summary: >-
  A board pane's controls row (filters, Columns, Sections, layout, card
  subtitle) stays one 22px line at every pane width down to the minimum,
  instead of wrapping onto two or more lines: as the pane narrows, the
  controls get more compact, and what doesn't fit moves into an overflow
  menu, with every control still reachable.
areas: [web]
related: [ZgOxmWCUqcGOgzpjaWDtK, Zh3VKwlGLJCExbslLfuFg, U960ZmVbpr4Od7RTmpbqh]
blockedBy: []
---

## Definition

### Goal

Stop narrow panes losing their height to controls. A board pane in a
narrow split shows its controls row on two or more lines, so a short
pane can be almost all chrome. The row should stay one line, whatever
the pane's width, and every control should stay reachable.

### Context

- The project page is a screen of panes (ZgOxmWCUqcGOgzpjaWDtK). Each
  pane has a header row (view picker; split side by side, split stacked,
  close) and, below it, the view's own controls row. Every control is
  22px tall, the height of the theme picker; a pane is at least 288px
  wide.
- A board pane's controls row has, on the left, the Filter button, one
  chip per filter ("Type: Fix ×") and Reset; on the right, the Columns
  and Sections dropdowns ("Columns: Status"), the layout switcher
  (horizontal / vertical) and the eye button (card subtitle). Today, when
  the pane is too narrow, the row wraps: e.g. in a half-width pane,
  Filter sits on one line and Columns, Sections, layout and the eye on
  the next; with filters set, it takes more lines.
- The worker on ZgOxmWCUqcGOgzpjaWDtK suggested this as a follow-up; the
  user chose to do it.

### User's decisions

- "Compact controls for narrow panes": do it.
- Earlier, on the pane screen: every control is the height of the
  Auto/Light/Dark switcher, even with an icon, and controls have little
  padding. That stays.

### Behaviour

- **One line, always:** a board pane's controls row is a single 22px
  line at every pane width from the minimum up, and never wraps. Wide
  panes look as they do today.
- **Getting more compact as the pane narrows** (my default, the worker
  may refine the steps and their order; the report says which steps
  exist and at what widths they apply):
  - Columns and Sections drop their "Columns:" / "Sections:" prefix and
    show an icon plus the chosen field instead (their name stays in the
    tooltip and for screen readers).
  - The filter chips collapse into the Filter button, which then shows
    how many filters are set (e.g. "Filter · 2"); opening it lists the
    filters, each one editable and removable as a chip is today, plus
    Reset.
  - At the narrowest, the controls that still don't fit move into one
    "More" (…) menu at the right end of the row, in their usual order,
    each working as it does in the row.
- **Nothing is lost:** every control can be reached and used at every
  width, by mouse and keyboard, and screen readers hear the same names
  as today. Changing a pane's width (dragging a divider, resizing the
  window, splitting) updates the row at once, without flicker, and an
  open menu or popover isn't left pointing at a control that moved.
- **Per pane:** each pane fits its own row to its own width; panes of
  different widths can show different steps at the same time.
- **Other views** get no new rules from this; the compact steps belong
  to the board's controls.

### Out of scope

- The pane header row (view picker, split and close buttons), which
  already fits at the minimum width.
- Changing what the controls do, or the pane's minimum size.

### Docs

- `AGENTS.md`: how the board's controls row compacts, and that new
  controls in the row must say how they compact (or go into the More
  menu).

### Done when

- At every board pane width from the minimum up, with no filters and with
  several filters set, the controls row is one line, and every control
  works from it (or from its compacted form or the More menu), by mouse
  and keyboard.
- The report has screenshots of the row at a wide, a half-width and the
  minimum width, with and without filters, and an open More menu, in
  light and dark.
- New logic (e.g. which step applies at which width) comes with tests.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

Started: reading the board toolbar, the shared controls and the pane frame.
