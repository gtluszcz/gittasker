---
title: Polish how the card subtitle items look
version: 6
type: feature
status: finished
updatedAt: 2026-11-02T21:19:38.735Z
createdAt: 2026-11-02T21:13:29.968Z
summary: >-
  Card subtitle items look polished: each area is a chip, the status is a
  pill with its dot centred on its name, and Created and Updated show the
  date and the time of day in the viewer's locale (hover still says which
  time). The chips and the pill share one 16px chip style, so cards are no
  taller; checked in both layouts and themes.
areas: [web]
related: [W0sOFkLWlZpslcEl8bIyU, qiefWEAOkVmyHw32jtUpy]
pr: 35
---

## Definition

### Goal

The card subtitle can show many items now (W0sOFkLWlZpslcEl8bIyU), and
some read poorly: areas run together as text, the dates hide when in the
day something happened, and the status's dot sits off-centre from its
name. Make each item easy to read at a glance.

### Context

- The eye button in the board toolbar picks which items a card's subtitle
  shows: Type, Id, Status, Created, Updated, PR, Areas and Worktree
  (W0sOFkLWlZpslcEl8bIyU, PR #33). Each item is defined once, with how
  it's drawn.
- Today: Areas are comma-separated text; Created and Updated show only the
  date (the full time on hover); Status is its coloured dot and name, with
  the dot not vertically centred on the text.
- Tasks migrated from before format version 6 all have the same created
  time (qiefWEAOkVmyHw32jtUpy).
- This task needs PR #33 merged first.

### User's decisions

- "Areas need chips."
- "createdAt and updatedAt need the actual hour, not only the date."
- "The state should be vertically centred with its colourful dot,
  possibly both inside a pill."

### Behaviour

- **Areas:** each area is its own small chip (a rounded pill with a quiet
  fill, the area's name inside), in the task's order, wrapping with the
  rest of the subtitle on narrow cards.
- **Created and Updated:** the date and the time of day, hours and
  minutes, in the viewer's locale and time zone (e.g. "Nov 2, 2026,
  21:03", or "9:03 PM" where the locale uses it). The hover still says
  which time it is ("Created …" / "Updated …").
- **Status:** a pill holding the status's coloured dot and its name, the
  dot vertically centred on the text (my reading of "possibly": the pill
  is in; drop it if it looks heavy).
- Chips and pills share one style (height, padding, radius, fill from the
  theme tokens, text size), sized to sit in the subtitle line without
  making cards taller than a line of chips needs, in both themes.
- Everything else about the subtitle is unchanged: which items exist,
  their order, the defaults, the eye button, the worktree being the part
  that's cut short, and unreadable-file cards.
- The changes stay within each item's own definition (and a shared chip
  style), so items keep being defined once each.

### Out of scope

- New subtitle items, or changing the task dialog.

### Docs

- `AGENTS.md`'s Card subtitle section matches the new look.

### Done when

- With every subtitle item on, cards show areas as chips, Created and
  Updated with the time of day, and the status as a centred dot and name
  in a pill, in both layouts and both themes.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

Areas are chips, the status is a pill with its dot centred on its name,
and Created and Updated show the date and the time of day. The chips and
the pill share one style. Checked in a browser with every item on, in both
layouts and both themes, and on narrow horizontal columns.

### What was done

- One shared chip style for the subtitle: a 16px-tall rounded pill with
  the `fill-tertiary` theme fill and 11px text, as tall as the subtitle's
  line of text, so a line of chips makes a card no taller than a line of
  text. Every chip-like item uses it.
- Status: the coloured dot and the status's name inside that pill, the
  dot centred on the text.
- Areas: one chip per area, in the task's order. On a narrow card the
  chips wrap onto more lines (as a group first, then one by one when one
  line can't hold them all). The hover still lists them all.
- Created and Updated: the date and the time of day, hours and minutes,
  through the existing locale-aware time formatter (`toLocaleString` with
  the medium date and short time styles), so the clock follows the
  viewer's locale (24-hour or AM/PM) and time zone. The hover still says
  "Created …" / "Updated …".
- Each change lives in its own item's definition; which items exist,
  their order, the defaults, the eye button, the worktree being the part
  cut short and broken-file cards are unchanged.
- AGENTS.md's Card subtitle section describes the new look and the
  shared chip.

### Key findings

- The subtitle's pure logic (which items a card shows) didn't change, so
  its tests stay as they are; only the items' drawing changed.
- With every item on, a card's subtitle is three or four lines on a
  narrow column: the two full times are the widest items. The two times
  sit side by side and look alike; only the hover tells them apart (as
  the definition asks).

### Decisions

- Chip height 16px with 11px text, so cards with chips are exactly as
  tall as before; a taller chip (say 18px) would make every line holding
  one taller than a line of text.
- The pill (status) is kept: in the screenshots it reads as light as the
  area chips, not heavy.
- Chip text inherits the subtitle's secondary label colour, to keep the
  subtitle quiet.

### Follow-ups

- Created and Updated could be told apart without hovering (e.g. a small
  icon or a "Created"/"Updated" prefix), if the user finds them
  confusing side by side.
