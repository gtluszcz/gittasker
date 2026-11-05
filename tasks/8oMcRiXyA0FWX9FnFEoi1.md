---
title: Hide empty board columns and drop the lock
version: 8
type: feature
status: finished
updatedAt: 2026-11-05T17:35:48.564Z
createdAt: 2026-11-05T17:14:34.970Z
summary: >-
  The board shows only columns with tasks for every field and layout
  (Status and Type included), live as tasks and filters change; each
  column opens and closes with its chevron alone, starting open, with no
  lock or automatic collapse. A closed column is a compact strip, 34px
  wide or tall, a 22px chevron with 6px around it (review round 1).
  Closed columns are kept in the board pane's state per field, group and
  project, copied by a split, never stored; an empty project says "No
  tasks yet".
areas: [web]
tags: [board]
related: [Amww5eRdmL8Md36r6kiVW, jBf6xnMJ9tkm9W09dcyTI, KA49brVl7A9Y9n6egeoFp]
blockedBy: []
pr: 47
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
- Review round 1: "in the same PR, tighten the column closed header both
  in horizontal and vertical, make it narrower" (the closed strip just
  wide, or tall, enough for its chevron, about 22px like the compact
  controls, its mark, name and count), then "just a tiny bit more
  padding please, like p-1" (about 4px around the strips' contents),
  then "eh maybe p-1.5?" (about 6px, replacing the p-1 note).
- Review round 1, the board's padding: "also there is a padding around
  the board which I don't like", then "not right against, p-1", then
  "same as gap": the padding between the pane's edges and the board is
  as large as the gap between columns, on every side, in both layouts
  (the last note replaces the two before it).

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

## Report

### Summary

The board shows only columns with tasks, for every field and in both
layouts; each column opens and closes with its chevron alone, starting
open; the lock and the automatic collapse are gone. Which columns are
closed is now part of the board pane's state, so a split copies it.
After review round 1, the closed strips are compact: 34px wide
(horizontal) or tall (vertical), a 22px chevron with 6px around it,
and the board's padding is as large as the gap between columns (16px,
as it already was). Finished, PR #47.

### What was done

- Grouping: columns are made only for groups with tasks, fixed groups
  (Status, Type) included, in the field's order. Sections were already
  like this. The field definitions' comments no longer promise every
  fixed group as a column.
- Closed columns: a new pure module keeps the closed columns as a list
  of keys (field and group) for the project they were set on, with a
  toggle; it's a new `closedColumns` entry of the board pane's state
  (start: none, all open). The board reads it and the chevron toggles
  it; there's no other way a column opens or closes.
- Removed the lock button, its sliding slot, the "automatic" state and
  the lock icon component (used nowhere else).
- "No tasks yet" in place of the board when the project has no parsed
  tasks and no filters; "No tasks match the filters" is unchanged.
- Tests: grouping (no empty columns for fixed groups, none with no
  tasks, a column coming and going as tasks change, and "no column is
  empty" in the every-pair-of-fields check), the real fields' tests, the
  filter tests (a filtered group with no tasks gives no column), and the
  new closed-columns tests.
- `AGENTS.md`: the board, the field definitions, Status, Day, Type,
  filters, layouts and icons updated; the lock, automatic collapse and
  "fixed groups as columns are all shown even when empty" removed.

### How it was tested

- `yarn lint`, `yarn test`.
- The browser build with the standalone server on a demo repo with
  to do, in progress and finished tasks of types feature and fix (no
  backlog, cancelled or chore), driven by a headless Chrome script:
  - Status columns: To do, In progress, Finished only; no lock anywhere.
  - Closing In progress moves the focus to its expand chevron; it stays
    closed after a layout switch, after switching the columns to Type
    and back, and in both panes after a split.
  - Type columns: Feature and Fix only; Fix closed.
  - Live: moving the two in-progress tasks to cancelled and backlog
    hid In progress and showed Backlog and Cancelled; moving them back
    brought In progress back, still closed.
  - A Status filter on Finished shows the Finished column alone.
  - A project with no tasks shows "No tasks yet".
- Screenshots (local, in the orchestrator's scratchpad `shots/`, `c1-`
  prefix): `01-status-horizontal`, `02-status-vertical`,
  `03-type-vertical`, `04-type-horizontal` (each `-light` and `-dark`,
  one column closed), `05-live-moved-light`, `06-filtered-light`,
  `07-split-light`, `08-no-tasks-light`.

### Decisions

- **The closed state moved from the board's React state into the
  pane's state** (`BoardPaneState`), as the definition asks for a split
  to copy it. Stored as a list of keys rather than a record, so the
  default (`undefined`, all open) needs no entries.
- **Per project**, like the filters: another project starts with every
  column open, as the board did before (it was keyed by project). Closing
  a column in another project drops the first project's closed columns,
  as setting a filter there does.
- **Closed is the only state stored**: open is the default, so a column
  never touched and one opened again look the same, and nothing is
  "automatic".
- **"No tasks yet" counts parsed tasks:** with only unreadable files,
  the broken-files strip shows above "No tasks yet".
- The closed strip's look, animation and the chevrons' focus handling
  are unchanged; only the lock was taken out of them.

### Review round 1

The user asked for tighter closed-column strips in both layouts, then
for "a tiny bit more padding, like p-1", then "eh maybe p-1.5?".

- **Horizontal:** the sideways strip went from 44px to 34px wide: the
  chevron is a 22px compact-control square (`CONTROL_SQUARE`, 14px
  icon) with 6px (`p-1.5`) around it, 8px between the chevron, mark,
  name and count (was 12px), 12px text (was 13px), 8px corners (was
  12px).
- **Vertical:** the strip went from 40px to 34px tall: the same 22px
  chevron with 6px above and below, 12px text, 8px corners.
- Unchanged: the chevron opens it (checked with Enter, the focus going
  to the open column's chevron), the focus ring shows whole around the
  chevron in both layouts, and the open/close animation is the same
  (only the closed sizes changed). The open column's header is
  unchanged.
- Checked: `yarn lint`, `yarn test`, and the browser build measured in
  headless Chrome (horizontal strip 34px wide, vertical 34px tall,
  chevron 22px at 6px from the strip's top and left edge).
- Screenshots (`c2-` prefix, local): `01-horizontal` and `03-vertical`
  (each `-light` and `-dark`, In progress closed), and close-ups with
  the keyboard focus ring, `02-horizontal-focused` and
  `04-vertical-focused` (each `-light` and `-dark`).

Decisions:

- **Sizes:** 34px both ways, from the user's `p-1.5` around the 22px
  chevron. First 28px (3px around), then 30px (the user's `p-1`), both
  of which the user found a bit tight.
- **12px text** in both strips, the compact controls' size, so the
  sideways name fits the narrow strip; still uppercase and medium
  weight like the header.
- **The vertical strip keeps `px-4` across** (only the height was
  tightened): it lines up the mark, name and chevron with the open
  column's header and the cards, so closing a column doesn't shift
  them sideways; `p-1.5` all round would put the dot close to the
  strip's rounded edge. Its order stays mark, name, chevron, count,
  like the header.

The board's padding (same round): the user first asked to remove it,
then for `p-1`, then for "same as gap".

- **Result: 16px on every side in both layouts, which is what the
  board already had** before this round. Both layouts' gap between
  columns is 16px (`gap-4`), and the padding was already 16px
  everywhere: across the pane's content, under the controls row and
  under the board. So the final code for the padding is the same as
  before the round (only comments now say it matches the gap). The
  `p-1` version in between was built and measured (4px on every side)
  but replaced.
- Measured in headless Chrome: the first column and card start 16px
  from the pane's left edge and 16px below the top of the pane's
  content, in both layouts. In the horizontal layout the column's box
  starts 4px higher, and the board's scroller 4px higher still, so the
  header chevron's focus ring isn't clipped. That was already the case,
  and what's drawn starts at 16px.
- **Worth knowing:** above the board, the visible space under the
  controls row is 20px: that row's own 4px of bottom padding plus the
  board's 16px. If the user wants the visible space there to be 16px
  too, the board's top padding would be 12px (`pt-3`). I didn't do
  that, since the note was about the board's own padding.
- Screenshots (`c2-` prefix, local): `05-vertical-corner` and
  `06-horizontal-corner` (each `-light` and `-dark`), close-ups of the
  board's top-left corner.

### Follow-ups

- None found.
