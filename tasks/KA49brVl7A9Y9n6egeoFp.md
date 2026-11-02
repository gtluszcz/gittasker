---
title: Choose what the board's columns and sections group by
version: 5
type: feature
status: finished
updatedAt: 2026-11-02T17:22:34.368Z
summary: >-
  The board toolbar has Columns (Status | Day) and Sections (Day | Status |
  None) selectors in the layout switcher's row; the columns' field is
  disabled in Sections and picking the sections' field in Columns swaps
  the two. Every combination works in both layouts, live, with hand
  collapse per field and group. Day columns run oldest to newest left to
  right (starting scrolled to the newest) and newest at the top when
  stacked; day sections are newest at the top. Grouping fields are defined once each in
  a field list that the board and toolbar read generically, so adding
  one (type, area) is one new entry; the grouping is tested with made-up
  fields and every pair of fields.
areas: [web]
related: [BplElNJemc9NMRKf3rJNI, wkSsgh5zllCPz63davoV1]
pr: 26
---

## Definition

### Goal

Let the user choose how the board breaks the tasks down. Today the board
always makes one column per status and, inside each column, one section
per day the tasks were updated (BplElNJemc9NMRKf3rJNI). The user wants to
flip that: one column per day, and inside each day's column one section
per status, to see what happened on each day.

### Context

- The board has a toolbar right below the project page's header, with its
  controls on the right; today its only control is the layout switcher
  (horizontal / vertical, wkSsgh5zllCPz63davoV1), a segmented control.
  Controls that change what the board shows go there.
- Status columns: all five statuses are always shown, in a fixed order,
  each with a count; an empty column collapses to a strip, and the user can
  collapse or expand any column by hand (a lock shows a hand setting; a
  click on the lock makes it automatic again). Hand settings are shared by
  both layouts and never stored.
- Day sections: the cards of a column grouped by the calendar day of their
  `updatedAt` in the viewer's time zone, newest day first, each under a
  small quiet date label in the viewer's locale with the year ("Oct 25,
  2026").
- Files that can't be parsed are error cards in a strip above the board,
  outside the columns.

### User's decisions

- "I want selectors on top of the board that allow me to choose that,
  e.g. break down by date to columns and then each column into sections by
  state."
- "Right now we have just two fields to break down by, state and
  updatedAt, but I expect more in the future; it needs to be extendable."
  Status and day are the first two of a list of grouping fields that will
  grow (likely candidates: type, area, worktree). Adding one later must
  mean defining that one field (which group a task falls in, the groups'
  order, how a group's column header and section label look) in one
  place, after which it's offered in both selectors and works in every
  combination and both layouts. It must not mean touching every view or
  adding a case for each pair of fields.
- "You should not be able to choose the same scope in both selectors."
  Asked how, the user chose: the field the columns use is disabled in
  Sections, and choosing in Columns the field the sections use swaps the
  two (rather than disabling it in Columns too).

### Behaviour

- The toolbar gets two selectors next to the layout switcher, in the same
  segmented style (my default: two selectors, so each level is chosen on
  its own):
  - **Columns:** Status | Day.
  - **Sections:** Day | Status | None.
  Both list every grouping field; Sections adds None. The selectors must
  stay usable when there are a few more fields (if a segmented control
  gets too wide, another control is fine; the worker decides).
- The same field can never be chosen in both selectors (the user's
  decision, below). In Sections, the field the columns use is disabled.
  In Columns, choosing the field the sections use swaps the two: the
  sections take the field the columns had (Status columns with Day
  sections → Day columns with Status sections, in one click). It works
  the same for any number of fields.
- The start is Status columns with Day sections, the board as it is
  today. Like the layout and the theme, the choice is kept while
  navigating and never stored: a reload starts from the default (my
  default).
- **Status columns** behave exactly as today, sections aside. With None,
  each column is one list of cards, newest `updatedAt` first, then by id.
- **Day columns:** one column per local day that has at least one task,
  newest day first; days with no tasks get no column. The header is the
  date in the same format as the day labels, with the count of cards. No
  status colour in the header.
  - Day columns are never empty, so they never collapse by themselves;
    the chevron and lock still let the user collapse one by hand, kept per
    day, apart from the status columns' hand settings (my default).
  - With None, a day column's cards are newest `updatedAt` first, then by
    id.
- **Status sections:** one section per status that has tasks in that
  column, in the board's status order; statuses with no tasks there get no
  section. Each starts with a small quiet label with the status name,
  marked with its status colour as in the column headers (my default),
  then its cards, newest `updatedAt` first, then by id.
- Both layouts support every combination: in the horizontal layout day
  columns go left to right and the board scrolls sideways when there are
  many; in the vertical layout they stack top to bottom.
- Live updates work in every combination: when a task changes status or
  `updatedAt`, its card moves to its new column and section, columns and
  sections appear and disappear as needed, and counts follow.
- Unchanged: cards and the task dialog (opening, closing, focus going back
  to the card), the broken-files strip, the theme colours (light and dark).

### Out of scope

- Grouping by anything else (type, area, worktree), or ranges other than
  the day (week, month). The design leaves room for them (above), but
  adds none now.
- Fields with several values per task (`areas`) or none (`pr`) aren't
  needed yet; the design shouldn't rule them out, but needn't handle them.
- Storing the choice, or putting it in the URL.

### Docs

- `AGENTS.md` describes the two selectors and the day-column view, next to
  the board toolbar and the day groups.

### Done when

- The toolbar has the Columns and Sections selectors, and every allowed
  combination shows the tasks as described, in both layouts and both
  themes.
- The default board looks as it does today.
- A task edit (status or `updatedAt`) moves its card live in every
  combination.
- Hand collapsing works for day columns as well as status columns.
- Status and day are each defined once, as grouping fields, and the
  report shows what adding a third field (e.g. type) would take: one new
  definition, nothing else. The grouping logic is covered by tests that
  don't depend on which two fields are used.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

Done. The board's toolbar has Columns and Sections selectors next to the
layout switcher, and the board can show status columns with day sections
(the default, as before), day columns with status sections, or either
kind of column with no sections, in both layouts and both themes. The day
sections of BplElNJemc9NMRKf3rJNI were generalized rather than
duplicated: the board now groups by "grouping fields", each defined once,
and nothing outside the field list knows which fields exist. After the
user's review on PR #26, later days are further right and higher: day
columns go oldest to newest left to right, and newest at the top when
stacked.

### What was done

- **Grouping fields.** A field is one entry in the web's board field list
  (`BOARD_FIELDS`): its name in the selectors, `groupsOf(task)` (the
  groups a task falls in), the groups' order (a fixed list, whose groups
  are all shown as columns even when empty, or a `compare` for
  open-ended groups, shown only when they have tasks), `label(group)`
  for column headers and section labels, and an optional `accent(group)`
  (the dot colour). The order is top to bottom (sections, and columns in
  the vertical layout); a field can set `reverseHorizontally` to put its
  columns side by side in the reverse order. Status (fixed, status order,
  status colours, same order in both layouts) and Day (local day of
  `updatedAt`, newest at the top, reversed side by side, "Oct 25, 2026"
  labels) are the two entries.
- **Generic grouping.** One pure function groups the tasks into columns
  by one field and each column into sections by another (or none).
  Tasks keep their order (newest `updatedAt` first, then by id)
  everywhere; sections never include empty groups. The previous
  day-specific selector and day-groups component were replaced by this,
  and the project selector now only returns the parsed and broken tasks
  (the grouping is applied with `useMemo` in the dashboard, so switching
  fields doesn't depend on the project's state).
- **Selector rules** are two small pure functions: choosing a field in
  Columns that the sections use swaps the two; in Sections, the columns'
  field is disabled (and choosing it changes nothing).
- **Toolbar.** "Columns" and "Sections" segmented controls, each with its
  name in front as quiet text, in the same row as the layout switcher,
  on its left. The segmented control gained disabled segments (dimmed,
  with a "Used by the columns" tooltip).
- **Board.** Columns, strips and section labels are drawn from the field
  (label, accent dot only when the field has one, count). Day columns
  have no colour; status sections have a small status dot. Hand collapse
  is kept per field and group, so day columns' hand settings are apart
  from status columns' and both survive switching back and forth. Day
  columns are never empty, so they never collapse on their own.
- **Review fix: direction of days (PR #26 review).** The user asked for
  later days on the right in day columns, and higher within a column.
  Day columns in the horizontal layout now go oldest (left) to newest
  (right). The board starts scrolled to the right end when it opens,
  when it switches to day columns, and when it switches to the
  horizontal layout. Stacked day columns and day sections stay newest at
  the top, and status columns keep their order in every layout. All of
  this comes from the `reverseHorizontally` flag on the day field: the
  grouping function takes the layout and reverses a flagged field's
  columns, and the board scrolls to the end for a flagged field. Nothing
  names `day` outside its definition.
- **State.** The choice lives in `Root` next to the layout and theme,
  shared through a React context, never stored: navigating keeps it, a
  reload starts at status columns with day sections.
- **Docs.** AGENTS.md describes the grouping fields, the selectors, how
  to add a field, and the toolbar row.

### Adding a third field

Adding `type` is this one entry in the field list (plus importing
`typeLabel` in the same file); nothing else changes, and it then appears
in both selectors and works with every other field in both layouts:

```ts
  type: defineField({
    name: 'Type',
    groupsOf: (task) => [task.content.type],
    groups: ['feature', 'fix', 'chore'],
    label: (type) => typeLabel[type],
  }),
```

A field with several values per task, such as `areas`, is also one entry:
a task is shown in each of its groups, and a task with no value needs a
group of its own:

```ts
  area: defineField({
    name: 'Area',
    groupsOf: (task) =>
      task.content.areas.length > 0 ? task.content.areas : [''],
    compare: (a, b) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)),
    label: (area) => (area === '' ? 'No area' : area),
  }),
```

I checked this: with both entries added temporarily, the types checked and
all tests passed (including every pair of the four real fields and the
made-up ones), then I removed them again.

### How it was tested

- Unit tests for the generic grouping use made-up fields only (fixed
  groups, open-ended groups, several groups per task), and one test runs
  for every ordered pair of different fields, made-up and real: every
  task is on the board, each column holds exactly its group's tasks in
  the given order, sections are never empty and between them hold the
  column's tasks, each in order. The selector rules (swap, disabled,
  None) have their own tests. The pair test runs in both layouts and
  checks that a field with `reverseHorizontally` has its columns
  reversed only side by side. A separate test checks that sections keep
  the field's order. The status and day fields have tests from project
  state to board for both directions and for no sections, including day
  columns oldest first side by side and newest first stacked, and status
  columns in the same order in both layouts (the day tests moved here
  from the old selector tests).
- In headless Chrome against a standalone server on this repo: all
  combinations in both layouts, light and dark; collapsing a day column
  by hand, switching to status columns and back (the setting stays); and
  a live edit of a task file moved its card to another section and back
  without a reload. After the review fix, in a narrow window: day columns
  oldest to newest left to right, scrolled to the right end after
  switching to them, after switching back to horizontal and after a
  reload; stacked newest first; status columns still start at the left.
- `yarn lint` and `yarn test --force` pass.

### Key findings

- A multi-valued field returning no group for a task would drop that task
  from the board. The pair test caught this with a draft `area` field, so
  the contract is now explicit: `groupsOf` never returns an empty list,
  and a field gives tasks with no value a group of their own.

### Decisions

- **Toolbar placement (the user's instruction: same row as the layout
  switcher, left end or next to the switcher):** on the right, next to
  the switcher, in the order Columns, Sections, layout. The toolbar
  already keeps its controls on the right, and the three controls all
  change how the board is shown, so they read as one group. The row
  wraps only when the window is too narrow for it.
- Segmented controls for both selectors, with text segments. With two or
  three fields they fit easily. With five or more, Sections would get
  wide; then a pop-up menu would be the next step (a follow-up below).
- Hand-collapse settings are kept per field and group (e.g. `day:2026-11-02`,
  `status:backlog`), so each field's columns keep their own settings, as
  the definition's default asks.
- Column headers keep the uppercase style for every field, so a day
  column reads "OCT 25, 2026" (the same date format as the labels, styled
  like the other column headers).
- The `<time>` element of the old day labels was dropped: labels are
  plain text from the field's `label`, so every field draws the same way.
- **Day columns side by side start scrolled to the right end** (the
  orchestrator's default for the review fix), so the newest days are in
  view: when the board opens, switches to day columns, or switches to
  the horizontal layout. A day column that appears live (a new day)
  doesn't scroll the board.
- **Stacked day columns are newest at the top** (the orchestrator's
  default, following "later days higher").
- The direction is a field flag, `reverseHorizontally`, rather than two
  separate orders per axis. The field's order already reads top to
  bottom, and a timeline field only needs to flip it side by side.
- Grouping is applied in the dashboard with `useMemo` instead of a
  selector per field pair, so the project selector stays independent of
  the toolbar choice.

### Follow-ups

- When more fields are added, Sections may get too wide for a segmented
  control; switch both selectors to pop-up menus then.
- If the user wants it, keep the board scrolled to the right end when a
  new day column appears live while it was already scrolled there.
