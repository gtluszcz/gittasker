---
title: Group the board by task type, with an icon per type
version: 5
type: feature
status: finished
updatedAt: 2026-11-02T17:49:32.509Z
summary: >-
  The board can group columns and sections by Type (Feature, Fix, Chore;
  all three columns always shown), added as one field definition. Each
  type has a 16px hand-drawn icon where statuses have their dot: a red
  ribbon badge (BookmarkFill), an orange ladybug (LadybugFill) and a gray
  wrench (WrenchFill). The fields' dot colour became a mark (a dot or an
  icon, as data) that the Mark component draws, ready for the filters
  task to reuse.
areas: [web]
related: [KA49brVl7A9Y9n6egeoFp]
pr: 27
---

## Definition

### Goal

Let the user break the board down by task type (feature, fix, chore), as
they can by status and by day, and make each type recognisable at a glance
by its own small icon.

### Context

- The board's toolbar has two selectors, Columns and Sections, that choose
  which field the board groups by (KA49brVl7A9Y9n6egeoFp). The fields today
  are Status and Day; Sections also has None. That task built the fields
  so that a new one is a single definition, offered in both selectors and
  working in every combination and both layouts. This task is the first
  field added that way.
- Status columns and status sections show a small coloured dot before the
  status name. Day columns and sections have no mark.
- Every task has a type, `feature`, `fix` or `chore`; files from before
  format version 5 have none and are read as `feature`. The task dialog
  shows the type as plain text.
- The app's icons are drawn by hand in the style of Apple's SF Symbols and
  never copied from them (the project's rules say why and how).

### User's decisions

- "Add a breakdown by Type."
- "You know how states have these colourful dots next to their name. Types
  should have an icon: a small ladybug for fix, a wrench for chore, and a
  badge like this for features, just without text, and all icons small,
  16px." The badge the user showed is a horizontal ribbon banner: a
  rectangle whose right end is cut into a notch (a swallowtail), with
  "NEW" on it. Here: the same shape, no text.

### Behaviour

- Type is offered in both selectors, after Status and Day: Columns is
  Status | Day | Type, Sections is Day | Status | Type | None. The rules
  for the two selectors are unchanged (the field the columns use is
  disabled in Sections; choosing in Columns the field the sections use
  swaps them).
- The types' order is Feature, Fix, Chore (my default). As columns, all
  three are always shown, like the status columns: an empty one collapses
  to a strip, and the user can collapse or expand one by hand. As
  sections, only types with tasks in that column are shown.
- Each type's column header and section label shows its icon, 16px, where
  a status shows its dot, followed by the type's name (Feature, Fix,
  Chore): a ribbon badge with a notched right end for Feature, a ladybug
  for Fix, a wrench for Chore.
- The icons are filled shapes in one colour each, from the app's system
  colours: Feature red (like the badge the user showed), Fix orange, Chore
  gray (my default). They read clearly in light and dark themes.
- Status and Day look and behave as before; every existing combination is
  unchanged.
- Tasks are within a type column or section in the board's usual order,
  newest `updatedAt` first, then by id.

### Out of scope

- Showing the type icons anywhere else (on cards, in the task dialog).
  That can be a follow-up.
- Changing the selector controls' style; if three fields make them too
  wide on a narrow window, say so in the report.

### Docs

- `AGENTS.md` lists Type among the grouping fields and names the new
  icons.

### Done when

- Type columns and Type sections work with Status and Day in every
  combination, in both layouts and both themes, with live updates when a
  task's type changes.
- Each type shows its 16px icon in its column header and section label.
- Adding Type was one new field definition plus its icons: nothing else
  in the board or the toolbar names a type. The report says so.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

Type is now a board grouping field next to Status and Day, offered in
both the Columns and Sections selectors. Each type has a 16px icon where
statuses have their dot. Adding it took one field definition plus the
type data (order, labels, icons). The fields' dot colour (`accent`) was
generalised into a mark that any view can draw.

### What was done

- **Marks instead of accents.** A field's optional `accent(group)` (a
  Tailwind background class for a dot) is now `mark(group)`, a
  `GroupMark`: plain data, either `{ kind: 'dot', color }` (a background
  class) or `{ kind: 'icon', icon, color }` (an icon component and a text
  colour class; the icons draw in `currentColor`). One new `Mark`
  component draws any mark: a dot (smaller in section labels) or a 16px
  icon. The board's column headers, collapsed strips (both layouts) and
  section labels all use it, and none of them know which field they show.
  The filters task (U960ZmVbpr4Od7RTmpbqh) can render a field's values
  with `field.mark?.(value)` and `Mark` the same way.
- **The Type field**, one entry in the board's field list: a task's
  groups are `[task.content.type]`, the groups are fixed (Feature, Fix,
  Chore), the labels are the existing type labels and the mark is the
  type's icon. Since its groups are fixed, all three type columns are
  always shown: an empty one collapses to a strip, and the chevron and
  lock work as for status columns. As sections, only the types with tasks
  in that column are shown. Tasks keep the board's order (newest
  `updatedAt` first, then by id). Old files without a type are read as
  features, as before.
- **Type data** next to the status data: `TASK_TYPES` (the board order,
  Feature, Fix, Chore) and `typeIcon` (each type's icon and colour). The
  colours are Feature red, Fix orange and Chore gray, from the app's
  system colours, so they adapt to light and dark.
- **Three hand-drawn icons** (16×16 viewBox, filled, `currentColor`, in
  the SF Symbols style and not copied from it), one component each:
  - `BookmarkFill`, the feature badge: a horizontal ribbon banner,
    rounded at the left end, with a swallowtail notch cut into the right
    end, and no text. It's named after SF Symbols' `bookmark.fill`,
    whose shape it is, turned on its side. SF Symbols has no ribbon
    banner symbol.
  - `LadybugFill` (like `ladybug.fill`): a round shell split into two
    wings with two spots cut out of each, a half-round head and two
    antennae.
  - `WrenchFill` (like the classic `wrench.fill`): an open-end wrench
    lying diagonally, with the jaw at the top right.
- **Tests:** the real-field tests now cover type columns (all three,
  empty ones included, in both layouts) with status sections, type
  sections under day columns, the selectors' field order
  (Status, Day, Type) and every field's marks. The existing every-pair
  test picks up Type on its own, so every combination of two fields in
  both layouts is checked (70 grouping tests).
- **Docs:** `AGENTS.md` describes marks, the Type field and its icons,
  and lists the new icons.

### Key findings

- **The Sections order in the definition doesn't match the code.** The
  definition (and the earlier docs) say Sections reads Day | Status |
  None. The app has always listed both selectors in the field list's
  order: Status | Day | None. Type follows that, so it's now Columns
  Status | Day | Type and Sections Status | Day | Type | None. Nothing
  existing changed. The docs said Day | Status, and now give the real
  order.
- **Adding Type touched no view code.** The toolbar, the board's columns
  and sections and the collapse state (kept per field and group, e.g.
  `type:fix`) needed no change. Besides the field definition, the type
  data and the icons, the only change was the generalised mark, shared by
  every field.
- Checked in the built app, in headless Chrome against a server on a free
  port, using this repo's tasks: type columns with status sections, status
  columns with type sections and day columns with type sections, in both
  layouts and both themes. An empty Fix column collapses to a strip that
  shows its ladybug. At 1100px and wider, the toolbar's three selectors
  fit on one row. On a narrower window the row wraps, as it already did
  (no style change, as the definition asks).
- Live updates need nothing new: a changed type reaches the board like
  any other edit, and the board groups again from the live tasks. The
  existing "reflects a changed task after grouping again" test covers
  this for any field. It wasn't checked by editing a file while the app
  was open.

### Decisions

- `mark` is data, not a render function or JSX, so other code can draw
  the same marks at its own size, and tests can compare them. A colour is
  a whole Tailwind class (`bg-…` for a dot, `text-…` for an icon), so
  Tailwind's scanner sees it.
- Icons are 16px in both column headers and section labels, as the
  definition says. Dots keep their two sizes.
- The icons are named after the SF Symbol each looks like, as the
  project's rule asks. The feature badge is `BookmarkFill` (a bookmark on
  its side) rather than a made-up name like `Banner`. If an upright
  bookmark is ever needed, it could get a `direction` like `Chevron`.
- The task dialog still shows its status dot with its own markup and
  the type as plain text. Out of scope (see Follow-ups).

### Follow-ups

- Show the type icons on cards and in the task dialog (the dialog's
  status dot could use `Mark` too). The definition left this for a
  follow-up.
- If more fields are added, the Sections control gets wide. Pop-up menus
  were already noted as the next step (KA49brVl7A9Y9n6egeoFp).
