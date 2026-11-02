---
title: Filter the board's tasks by status, type and day
version: 5
type: feature
status: finished
updatedAt: 2026-11-02T18:07:17.112Z
summary: >-
  The board toolbar's left end has filters: a Filter button (pick a
  grouping field, then several values with their marks, Add), one chip per
  filter (click to change, X to remove) and Reset. OR within a filter, AND
  across; the board, counts and task dialog show only matching tasks, the
  excluded columns of a filtered field are hidden, and "No tasks match the
  filters" shows when none do. Filters know no field (dimensions are the
  grouping fields; shown with a temporary Area field), are kept per
  project and never stored.
areas: [web]
related: [KA49brVl7A9Y9n6egeoFp, BMUN33ZUZpUOTgKpmjAsM]
pr: 28
---

## Definition

### Goal

Let the user narrow the board down to the tasks they care about, e.g. only
open fixes, or only what changed on certain days, by combining filters on
the same fields the board can group by.

### Context

- The board's toolbar, right below the project page's header, has the
  Columns and Sections selectors and the layout switcher, on the right
  (KA49brVl7A9Y9n6egeoFp). The left end of that row is empty.
- The fields the board groups by are each defined once, and everything
  built on them works for any field. Today they're Status and Day; Type
  is being added by BMUN33ZUZpUOTgKpmjAsM. Filters build on the same
  fields: a filter's dimensions are the grouping fields, and their values
  are the fields' groups.
- The app has an X icon (used by the task dialog's close button).

### User's decisions

- "First you choose a dimension (breakdown type), state / type / date,
  from a dropdown, and then you choose allowed values (you can choose
  many). After adding a filter it goes as a chip to the right of the
  filters selector. You have a reset button that clears all filters, or
  you can click an xmark icon on each chip to remove just this one
  filter."
- "Tasks need to match the filters": with filters on, only matching tasks
  are on the board, everywhere the board's tasks show up (below).
- "Filters will need to be extendable, just like breakdown types are."
  Filter dimensions come from the same one-definition-per-field list as
  the Columns and Sections selectors: adding a dimension means defining
  that one field in one place (which values a task has, the values'
  order and how a value is shown), after which it's offered in the
  Filter dropdown, its chips and matching work, and nothing in the filter
  code or the toolbar names it. The same applies to the dimensions there
  are now: Status, Type and Day get no special cases in the filters. The
  design must also leave room, without building them now, for a field
  offered only as a filter and not for grouping, and for a dimension
  whose values are picked another way than from a list (e.g. a date
  range for Day).

### Behaviour

- **Placement:** the filter controls sit at the left end of the board
  toolbar's row, with the grouping selectors and layout switcher staying on
  the right (my default). In order: the filter selector (a "Filter"
  button), the chips, then Reset. When the chips don't fit, they wrap onto
  more lines rather than pushing the controls on the right off screen.
- **Adding a filter:** the Filter button opens a dropdown listing the
  dimensions: every field the board can group by, by its name (Status,
  Day, and Type once it exists). Picking one shows that field's values as
  a multi-select list, then an Add button; Add is disabled until at least
  one value is chosen. Escape or a click outside cancels without adding.
  - Values are listed in the field's order, with the field's mark (status
    dot, type icon) where it has one (my default).
  - Fixed fields (Status, Type) list all their values. Day lists the days
    that have at least one task, newest first, in the same date format as
    the day labels (my default).
- **One filter per dimension** (my default): a dimension that already has
  a filter isn't offered again; clicking its chip opens the same value
  list to change its values instead.
- **Chips:** each filter is a chip showing the dimension and its values,
  e.g. "Status: To do, In progress"; a long list is cut with an ellipsis,
  and the chip's tooltip has the full list (my default). Each chip has an
  X icon that removes that filter alone.
- **Reset:** a Reset button after the chips removes every filter. It's
  shown only while there's at least one filter (my default).
- **Matching:** a task is shown when, for every filter, its value for that
  field is one of the filter's values: values within one filter are OR,
  filters are AND.
- **The board with filters:** only matching tasks are shown, in every
  grouping combination and both layouts. Counts count the shown cards.
  Columns of the field a filter applies to that the filter excludes are
  hidden (e.g. Status columns with a Status filter of To do and In
  progress show only those two columns); other columns behave as before,
  so an empty fixed column collapses (my default). A column hidden this
  way comes back when the filter is removed, with its hand collapse
  setting.
- When no task matches, the board says so plainly (e.g. "No tasks match
  the filters") with the Reset button still in reach (my default).
- **Live:** filters apply to live updates: a task edited to stop matching
  disappears, one edited to match appears.
- **The task dialog follows the filters too:** a task the filters hide is
  treated as not on the board. An open dialog whose task stops matching
  closes, as it does today when a task leaves the board, and a related
  task the filters hide is plain text in the dialog, like an id that isn't
  on the board.
- **Not filtered:** the broken-files strip (broken files have no fields
  to match) (my default).
- **Kept, not stored:** filters are React state like the grouping and the
  layout: kept while the user stays on the project, never stored; a
  reload or opening another project starts with none (my default).
- **Extendable** (the user's decision, above): filters know no field by
  name. A field added to the grouping fields later is offered as a
  dimension with no other change.

### Out of scope

- Free-text search, date ranges, negative filters ("not fix"), and saving
  filters or putting them in the URL.
- Filter-only dimensions and other kinds of value pickers aren't needed
  now; the design must leave room for them (User's decisions).

### Docs

- `AGENTS.md` describes the filters next to the board toolbar and the
  grouping fields.

### Done when

- A user can add a filter for each of Status, Day and Type (once Type
  exists), with several values, see it as a chip, change it from its chip,
  remove it with its X, and clear all with Reset.
- The board shows only matching tasks in every grouping combination and
  both layouts, counts follow, excluded columns of the filtered field are
  hidden, and live edits are filtered too.
- Adding a field needs no change to the filter code; the report shows
  this with a concrete example (e.g. a temporary extra field, removed
  afterwards). The filter logic is tested with made-up fields, not only
  Status, Type and Day.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

The board toolbar has filters at its left end: a Filter button that
opens a field list, then the field's values as checkboxes with their
marks; one chip per filter with an X; and Reset. Only matching tasks
show, on the board (every grouping, both layouts, counts) and in the task
dialog. The filters know no field: their dimensions are the grouping
fields, so a new grouping field gets filters with no other change.

### What was done

- A field-agnostic filter module: a filter is a field id plus a
  condition (one kind so far, `oneOf`: the picked groups). It matches
  tasks (OR within a filter, AND across filters, a task with several
  groups matches by any), narrows a grouping field to the filter's groups
  (so the columns a filter excludes are hidden, not shown empty, and a
  multi-valued task shows only under the kept groups), lists a field's
  choices (all fixed groups; open-ended ones only those the tasks have,
  plus any already picked, in the field's order), and adds, changes and
  removes filters (one per field, edited in place).
- The toolbar's filter controls, built by hand (no new dependencies): a
  popover with Escape and press-outside dismissal and focus handling,
  checkboxes in the field's order with the field's `mark` (`Mark`), Add
  disabled until a value is checked, a back button to the field list,
  chips "Field: values" cut with an ellipsis (full text in the tooltip),
  a click on a chip to change its values (Apply), the `Xmark` to remove
  one, Reset to remove all. A new hand-drawn `LineHorizontal3Decrease`
  icon on the Filter button. Theme tokens only.
- The Dashboard keeps the filters per project (React state; another
  project or a reload starts with none) and shows only matching tasks:
  board, counts and the task dialog's lookup (an open dialog whose task
  stops matching closes; a related task the filters hide is plain text).
  The broken-files strip isn't filtered. When nothing matches: "No tasks
  match the filters" with a Reset button; the board stays mounted
  (hidden), so hand collapse settings survive. The by-id selector the
  dialog used was replaced by a map of the shown tasks.
- Tests with made-up fields (fixed, open-ended, multi-valued), plus a
  loop over every real field. `AGENTS.md` describes the filters.

### Extendability, shown

A temporary Area field (several areas per task, open-ended) was added as
one `BOARD_FIELDS` entry plus its name in the test that lists the
offered fields, and nothing else:
https://github.com/gtluszcz/gittasker/commit/8d45ecaf34409f36d4b3f76f81ce9ad82b3fe61a
With it, Area was offered in the Filter list, listed the project's areas,
made a chip "Area: filesystem, server", and with Area columns showed only
those two columns (a task with both areas in both). Lint and tests
passed with it (the "every field" filter tests picked it up on their
own; 150 web tests). It was removed in the next commit.

Room left without building it: another way to pick values (e.g. a date
range for Day) is another condition kind, matched in the filter module
and with its picker in the filter controls; a field offered only as a
filter is one more id in the list the toolbar passes to the filter
controls, kept out of the grouping selectors.

### Key findings

- The web package's `lint:ts` (`tsc -p tsconfig.json --noEmit`) checks
  nothing: that tsconfig has `files: []` and only project references,
  which `-p` doesn't follow. Type errors only show in `build:*`
  (`tsc -b`). One slipped past `yarn lint` here and was caught by the
  build.

### Decisions

- Day's choices come from all the project's tasks, not narrowed by the
  other filters, so a filter's list doesn't change as other filters do.
- A filter on the sections' field narrows the sections too, like the
  columns (only matters for fields with several groups per task).
- The Apply button for an edited filter is disabled with nothing
  checked; removing a filter is its X.
- The Add/Apply buttons are blue text on a fill, not white on blue: the
  theme has no token for white text.
- The no-match message keeps the board mounted but hidden, so its hand
  collapse settings are kept.

### Checks

- `yarn lint` and `yarn test` pass; `build:browser` passes.
- Driven in headless Chrome against a standalone server: adding Status,
  Type and Day filters, editing a chip, removing one, Reset, no matches,
  light and dark, vertical layout, a narrow window (the right controls
  wrap below), and a live edit of a task file closing its open dialog
  when it stopped matching.

### Follow-ups

- Make the web package's `lint:ts` type-check its sources (e.g. `tsc -b`
  or `-p tsconfig.app.json`).

