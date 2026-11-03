---
title: Fix filter chips' values looking squashed together
version: 6
type: fix
status: finished
updatedAt: 2026-11-03T08:34:12.621Z
createdAt: 2026-11-02T21:25:09.853Z
summary: >-
  Filter chips no longer look squashed: values with marks (Status, Type)
  are set apart by a 10px gap instead of a comma, values without (Day) keep
  a comma, and the field's name and the X get more room. The values are
  inline text again, so a long list is cut mid-label with the ellipsis
  instead of dropping its last value whole.
areas: [web]
related: [U960ZmVbpr4Od7RTmpbqh, gsbfYLD1DJR5P7phH96Vs]
pr: 37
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

## Report

### Summary

A filter chip's values are now spaced as separate items: each mark sits
with its label, values with marks (Status, Type) are set apart by a gap
alone, values without (Day) by a comma and a smaller gap, and the field's
name and the X have more room. Checked with screenshots in light and dark;
`yarn lint` and `yarn test --force` pass.

### What was done

- Chip values: a 6px gap between a mark and its label, a 10px gap between
  values with marks and no comma ("Status: ● Backlog  ● To do  ● In
  progress"); a value without a mark gets a comma after the previous value
  and a 6px gap ("Day: 3 Nov 2026, 2 Nov 2026"). A field could mix both;
  the comma goes before every value without a mark.
- The gap after the field's name went from 4px to 6px, and the space
  between the last value and the X from 4px to 8px.
- The values are inline text again (the mark in a small inline box,
  centred on the text with `vertical-align: middle`), not one inline flex
  box per value. Before, a long list dropped its last visible value whole
  and left a blank stretch before the "…" ("● In progress, …"); now the
  label is cut mid-word ("● In progress…"). Height, one line, tooltip and
  accessible name are unchanged.
- The Filters paragraph of the project's agent notes describes the
  chip's spacing.

### Key findings

- `text-overflow: ellipsis` hides atomic inline boxes (`inline-flex`,
  `inline-block`) whole, so values laid out as flex boxes can't be cut
  mid-label; that's why the marks are small inline boxes and the labels
  plain text.

### Decisions

- No comma between values that have marks: the gap and the marks
  themselves separate them, and dropping the comma is what removes the
  "run of text" look. Days keep commas, with a gap smaller than between
  marked values (a 10px gap after a comma looked too loose).
- Kept the existing small dot (8px) and 16px type icons; only spacing
  changed.

### Testing

- Standalone server on port 3170 with a temporary data folder, headless
  Chrome over the DevTools protocol at 2x: added a Status filter (Backlog,
  To do, In progress), a Type filter (Feature, Fix) and a Day filter (two
  days), screenshotted the toolbar in light and dark, then widened Status
  to all five values and Day to all its days to check the ellipsis, before
  and after the change. The server and Chrome were stopped afterwards.
  The screenshots went to the orchestrator with the hand-off, not into
  the repo. Before: "Status: ● Backlog, ● To do, ● In progress" with
  each dot against its label and the commas against the next dot, and
  the five-status chip ending "● In progress, …" with a blank stretch.
  After: the values clearly apart in both themes, the type icons with
  room around them, and "● In progress…" cut mid-label.
