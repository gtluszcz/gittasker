---
title: Choose what the board's columns and sections group by
version: 5
type: feature
status: in_progress
updatedAt: 2026-11-02T17:06:17.398Z
summary: >-
  Add two selectors to the board toolbar, Columns and Sections, so the user
  can switch the board from status columns with day sections to day
  columns with status sections (or no sections), in both layouts. Built so
  that more fields to group by can be added later with little work.
areas: [web]
related: [BplElNJemc9NMRKf3rJNI, wkSsgh5zllCPz63davoV1]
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
