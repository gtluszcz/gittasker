---
title: Group the board by task type, with an icon per type
version: 5
type: feature
status: in_progress
updatedAt: 2026-11-02T17:43:34.294Z
summary: >-
  Add Type as a field the board's Columns and Sections selectors can group
  by, with a small 16px icon per type where statuses have their coloured
  dot: a ribbon badge for feature, a ladybug for fix and a wrench for
  chore.
areas: [web]
related: [KA49brVl7A9Y9n6egeoFp]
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
