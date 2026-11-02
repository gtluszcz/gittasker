---
title: Choose what task cards show in their subtitle
version: 5
type: feature
status: in_progress
updatedAt: 2026-11-02T20:54:39.564Z
summary: >-
  Add an eye button next to the layout switcher that opens a multi-select
  dropdown of the items a task card's subtitle can show (type, short id,
  status, updated date, worktree, PR, areas), so the user picks what cards
  show; items are defined once each so more can be added.
areas: [web]
related: [c5kJe6iod6bhJiHCYgu6Q, Zh3VKwlGLJCExbslLfuFg]
---

## Definition

### Goal

Let the user decide how much each task card shows, so the board can be
dense or detailed as needed, without changing code.

### Context

- A card shows the title, then a subtitle with the type's icon, the first
  8 characters of the id (full id on hover) and, on the right, the
  worktree's folder name (c5kJe6iod6bhJiHCYgu6Q). Unreadable-file cards
  show the full id and the worktree folder.
- The board toolbar's row has the filters on the left and, on the right,
  the Columns and Sections selectors and the layout switcher. The Columns
  and Sections selectors are becoming dropdowns (Zh3VKwlGLJCExbslLfuFg);
  the filters already have one. Build on the same dropdown; this task
  should come after Zh3VKwlGLJCExbslLfuFg.
- Statuses have a coloured dot and types an icon (the grouping fields'
  marks). The task dialog shows `updatedAt` in the viewer's locale and
  time zone.

### User's decisions

- "An eye icon next to the horizontal/vertical picker that will open a
  multiselect dropdown, which will allow me to choose what is displayed in
  the task cards' subtitle (type, id, status, updatedAt, createdAt, etc.)."
- No created date for now: task files have no `createdAt`, and the user
  chose to leave it out rather than change the format or read git
  history. Leave room to add it later.

### Behaviour

- An eye button sits right next to the layout switcher, in the same row
  (an eye icon, drawn for the app's icon set like the others). Clicking it
  opens a dropdown listing the subtitle items, each with a checkbox; any
  number can be on, none included. Toggling an item updates every card at
  once; the dropdown stays open until Escape or a click outside (my
  default, so several items can be toggled in one go).
- The items, in the order they appear on the card (my defaults for the
  list and order, beyond the user's examples):
  - **Type**: the type's icon (as today; the type's name on hover).
  - **Id**: the first 8 characters, monospace (full id on hover).
  - **Status**: the status's dot and name.
  - **Updated**: the `updatedAt` date in the viewer's locale and time
    zone (e.g. "Oct 25, 2026"; the full time on hover).
  - **PR**: "#16", when the task has one.
  - **Areas**: the task's areas, when it has any.
  - **Worktree**: the worktree's folder name, on the right of the
    subtitle as today (full path on hover); when space runs out it's the
    one cut short.
- Items a task has no value for (PR, areas) are left out of its card.
  When every item is off, or none has a value, a card shows just the
  title, with no empty line.
- The start is today's subtitle: Type, Id and Worktree on, the rest off.
  Like the other board settings, the choice is React state, kept while
  navigating and never stored: a reload starts from the default (my
  default).
- Unreadable-file cards keep today's line (full id and worktree), whatever
  is chosen (my default).
- **Extendable:** each subtitle item is defined once, in one place (its
  name in the dropdown, how it reads a task, how it's drawn), and the
  dropdown and the cards work from that list. Adding an item, such as a
  created date later, is one new definition. Where an item matches a
  grouping field (status, type), it reuses that field's mark and label
  rather than repeating them.
- The same in both layouts and both themes; cards stay one button that
  opens the task dialog.

### Out of scope

- A created date (see User's decisions).
- Changing the card's title, or showing the summary on cards.

### Docs

- `AGENTS.md` describes the eye button and the subtitle items, and how to
  add one.

### Done when

- The eye button opens a multi-select dropdown, and turning each item on
  or off changes every card, in both layouts and both themes.
- The default shows the subtitle as it is today.
- Adding an item is one definition; the report shows it (e.g. with a
  temporary item, removed afterwards).
- `yarn lint` and `yarn test` pass.
