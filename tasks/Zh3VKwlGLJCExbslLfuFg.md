---
title: Choose the board's columns and sections from dropdowns
version: 5
type: feature
status: in_progress
updatedAt: 2026-11-02T20:40:18.802Z
summary: >-
  Replace the Columns and Sections segmented controls in the board toolbar
  with dropdown selectors, keeping their rules (the columns' field
  disabled in Sections, picking the sections' field in Columns swaps
  them), so the toolbar stays compact as more fields are added.
areas: [web]
related: [KA49brVl7A9Y9n6egeoFp, BMUN33ZUZpUOTgKpmjAsM, U960ZmVbpr4Od7RTmpbqh]
---

## Definition

### Goal

The Columns and Sections selectors are segmented controls, one segment per
field, so they grow with every field added (Status, Day and Type today) and
already wrap the toolbar on narrower windows. Dropdowns keep them the same
size however many fields there are.

### Context

- The board toolbar's row has, on the right, the Columns selector (Status
  | Day | Type), the Sections selector (Status | Day | Type | None) and the
  layout switcher (horizontal / vertical, icons), all segmented controls
  (KA49brVl7A9Y9n6egeoFp, BMUN33ZUZpUOTgKpmjAsM). The filters sit at the
  left end of the row (U960ZmVbpr4Od7RTmpbqh), and their Filter button
  already opens a dropdown (a popover built in the app, no library).
- Rules: the field the columns use is disabled in Sections; choosing in
  Columns the field the sections use swaps the two. The fields are each
  defined once and the selectors list whatever fields exist.
- Earlier workers listed pop-up menus as the next step once the selectors
  got too wide.

### User's decisions

- "Columns and sections should be chosen from a dropdown selector instead
  of a picker like horizontal/vertical."
- The layout switcher (horizontal / vertical) stays a segmented control.

### Behaviour

- Columns and Sections are each a button showing the selector's name and
  current choice, with the field's mark if it has one (e.g. "Columns:
  ● Status", with a chevron) (my default for the wording). Clicking it
  opens a dropdown listing the choices: every field, plus None for
  Sections, each with its mark; the current one is checked.
- Choosing an item applies it at once and closes the dropdown. Escape or a
  click outside closes it without a change.
- In Sections, the columns' field is shown disabled (greyed, not
  choosable). In Columns, choosing the sections' field swaps them, as
  today.
- Keyboard: the button opens the dropdown with Enter, Space or the arrow
  keys; arrows move between items (skipping disabled ones), Enter picks,
  Escape closes and returns the focus to the button (my default).
- The dropdowns look like the filters' dropdown (same surface, spacing,
  check marks, theme tokens) in light and dark; if the filters' popover
  can be shared rather than duplicated, share it (it's also what the next
  card-subtitle task will need).
- The toolbar keeps its order: filters on the left; Columns, Sections and
  the layout switcher on the right. With the dropdowns, the right-hand
  controls fit on one row at narrower widths than today.
- Adding a field still needs no change to the selectors.
- Everything the selectors do is unchanged: the default (Status columns,
  Day sections), the swap, hand collapse settings, filters, both layouts.

### Out of scope

- Changing the layout switcher or the filters' behaviour.

### Docs

- `AGENTS.md`'s description of the board toolbar matches the dropdowns.

### Done when

- Columns and Sections are dropdowns with the behaviour above, by mouse
  and keyboard, in both themes.
- Every grouping combination can be reached as before.
- `yarn lint` and `yarn test` pass.
