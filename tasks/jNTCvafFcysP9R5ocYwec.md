---
title: Fix filter chips' values looking squashed together
version: 6
type: fix
status: in_progress
updatedAt: 2026-11-03T08:29:09.121Z
createdAt: 2026-11-02T21:25:09.853Z
summary: >-
  A filter chip's values run into each other ("Status: ● Backlog, ● To do,
  ● In progress ×"): marks, labels, commas and the X sit too close. Space
  the chip's parts so each value reads as its own item.
areas: [web]
related: [U960ZmVbpr4Od7RTmpbqh, gsbfYLD1DJR5P7phH96Vs]
---

## Definition

### Goal

Make a filter chip easy to read at a glance: where one value ends and the
next begins, and which part is the field's name, the values and the
remove button.

### Context

- The board toolbar's filters (U960ZmVbpr4Od7RTmpbqh) show each filter as
  a chip: the field's name, then its values, each with its mark (a status
  dot, a type icon; Day has none), joined by commas, then an X that
  removes the filter. A long list is cut short with an ellipsis, with the
  full list in the chip's tooltip.
- The user's screenshot of a Status filter, dark theme: "Status: ●
  Backlog, ● To do, ● In progress ×". Each dot sits right against its
  label, each comma right before the next dot, and the values look like
  one run of text.
- The card subtitle's status pill (gsbfYLD1DJR5P7phH96Vs) puts a status's
  dot and name together with the dot centred on the text; the chip's
  values can follow the same look.

### User's decisions

- "Make this not so squashed together" (about the filter chip).

### Behaviour

- Each value is one unit, its mark and label together: the mark
  vertically centred on the label with a small gap, as in the card
  subtitle's status pill.
- Values are clearly apart from each other: a visible gap between one
  value and the next, wider than the gap inside a value. Whether a comma
  stays between them, or the gap alone separates values that have marks,
  is the worker's call; values without marks (e.g. days) still need a
  visible separator.
- The field's name ("Status:") is apart from the first value, and the X
  is apart from the last value, so the X reads as a button, not as one
  more value.
- The chip stays one line and keeps its height; a long list is still cut
  short with an ellipsis, with the full list in the tooltip.
- The same in both themes, and for every field (Status, Type, Day).
- Nothing else about filters changes.

### Done when

- A Status filter with three values, a Type filter and a Day filter each
  read as separate values, in light and dark; the report shows
  screenshots of before and after.
- `yarn lint` and `yarn test` pass.
