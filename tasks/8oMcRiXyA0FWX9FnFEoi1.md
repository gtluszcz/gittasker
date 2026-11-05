---
title: Hide empty board columns and drop the lock
version: 8
type: feature
status: to_do
updatedAt: 2026-11-05T17:14:34.970Z
createdAt: 2026-11-05T17:14:34.970Z
summary: >-
  The board shows only columns that have tasks, whatever they group by;
  each shown column opens and closes with its chevron alone, starting
  open, and the lock on hand-collapsed columns goes away.
areas: [web]
tags: [board]
related: [Amww5eRdmL8Md36r6kiVW, jBf6xnMJ9tkm9W09dcyTI, KA49brVl7A9Y9n6egeoFp]
blockedBy: []
---

## Definition

### Goal

Make the board calmer: columns with no tasks take up room and attention
for nothing, and the automatic collapse plus a lock to undo hand settings
is more machinery than the user wants. A column is either there (it has
tasks) or not, and the user opens and closes it by hand.

### Context

- The Board view groups tasks into columns by a field picked in its
  toolbar (Status, Day, Type, Tag), optionally split into sections.
  Fields with fixed groups (Status, Type) show every column, even with
  no tasks; open-ended ones (Day, Tag) only show groups with tasks.
  Sections never show empty groups.
- Today an empty column collapses on its own to a narrow sideways strip
  (a short full-width strip in the vertical layout). Its chevron
  overrides that by hand, and a column set by hand shows a lock next to
  its chevron; clicking the lock makes the column automatic again
  (tasks Amww5eRdmL8Md36r6kiVW, jBf6xnMJ9tkm9W09dcyTI). The hand settings
  are kept per field and group in the pane's board state, never stored.
- A filter already hides the columns it excludes rather than showing
  them empty.

### User's decisions

- "The columns on the board that don't have any tasks should not be
  displayed, and the ones that are displayed can be opened and closed by
  clicking a chevron; get rid of the lock icon."
- The task's tag is `board` (a new tag the user approved).

### Behaviour

- **Only columns with tasks** are shown, for every field, in both the
  horizontal and vertical layouts, counting the tasks the pane's filters
  leave. Their order is the field's order as today (e.g. To do before
  In progress), only with the empty ones left out.
- **A column appears and disappears live:** when its last task leaves
  (a status change, a filter), the column goes; when a task arrives, it
  comes back.
- **Open and closed by hand only:** every column starts open; its
  chevron closes it to the strip collapsed columns use today (sideways
  in horizontal, short and full width in vertical, with its name and
  count), and opens it again. Nothing opens or closes a column on its
  own any more.
- **The lock is gone,** and with it the "automatic" state: no lock
  icon, nothing to click to reset a column. If the lock icon is used
  nowhere else, its icon component goes too.
- **Keeping the choice** (my default): a column's open or closed state
  is kept per field and group in the pane's board state as today, so a
  column that disappears and comes back, or a switch of layout, keeps
  it; never stored, a new pane or a reload starts with all open; a
  split copies it as the pane's other board settings are copied today.
- **No tasks at all** (my default): with no filters and no tasks, the
  board says "No tasks yet" instead of showing no columns; with filters
  that match nothing, the existing "No tasks match the filters" stays.
- **Unchanged:** sections, the Day field's timeline order and starting
  scroll, the filters' value lists (a Status filter still offers all
  five statuses), the task dialog, the toolbar.

### Out of scope

- Changing what sections show, or how cards look.

### Docs

- `AGENTS.md`: the board shows only columns with tasks; columns open and
  close by hand only; remove the lock, the automatic collapse and "fixed
  groups as columns are all shown even when empty".

### Done when

- No field shows an empty column in either layout, columns appear and
  disappear with their tasks, each opens and closes with its chevron
  and keeps that state as described, and no lock is left.
- New or changed logic (which columns show, the open or closed state)
  comes with tests.
- The report has screenshots of the board grouped by Status and by
  Type, with a column closed, in both layouts, in light and dark.
- `yarn lint` and `yarn test` pass.
