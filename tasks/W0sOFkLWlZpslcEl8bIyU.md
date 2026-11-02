---
title: Choose what task cards show in their subtitle
version: 6
type: feature
status: finished
updatedAt: 2026-11-02T21:12:12.885Z
createdAt: 2025-11-20T09:19:47.000Z
summary: >-
  An eye button next to the layout switcher opens a multi-select menu
  (Type, Id, Status, Created, Updated, PR, Areas, Worktree) of what task
  cards show under their title, updating every card at once; each item is
  one entry in SUBTITLE_ITEMS (Status and Type reuse the grouping fields'
  labels and marks), the default is the old subtitle (Type, Id, Worktree)
  and the choice is React state, never stored. Created was added after
  format version 6 brought createdAt (the user's later decision).
areas: [web]
related: [c5kJe6iod6bhJiHCYgu6Q, Zh3VKwlGLJCExbslLfuFg]
pr: 33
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

## Report

### Summary

Done: an eye button next to the layout switcher opens a multi-select
menu of the card subtitle's items, and every card shows the ones that
are on. Each item is one definition, shown below with a temporary item.
The default is the subtitle cards had before. After review, the branch
was rebased onto format version 6 (createdAt, task qiefWEAOkVmyHw32jtUpy)
and got a Created item (below).

### What was done

- An eye button right after the layout switcher (a new `Eye` icon, in
  the SF Symbols style, hand-drawn) opens the shared dropdown in its
  `many` mode: Type, Id, Status, Updated, PR, Areas and Worktree, each
  with a check mark. Toggling one changes every card at once, and the
  menu stays open until Escape, Tab or a click outside.
- Each subtitle item is one definition in one list: its name in the
  menu, how it reads a task (no value means the card leaves it out) and
  how it's drawn, plus where it sits (left, never cut short and wrapping
  onto more lines on a narrow card; or right, cut short, the worktree).
  The menu and the cards both work from that list. Status and Type use
  the grouping fields' labels and marks.
- Updated shows the day as the Day groups write it ("2 Nov 2026" in the
  viewer's locale) with the full time on hover; the full-time formatter
  the task dialog used is now shared rather than copied.
- Start: Type, Id and Worktree, today's subtitle. The choice is React
  state in the root component (like the layout and grouping), so
  navigating keeps it and a reload starts from the default.
- With nothing chosen, or no chosen item with a value, a card shows just
  its title. Unreadable-file cards keep their line (full id, worktree).
- Tests of the item list's logic (which items a task shows, their order
  whatever the order chosen, items without a value left out, start and
  end split, nothing at all) and of the list and the default.
- `AGENTS.md` describes the eye button, the subtitle items and how to
  add one.
- Checked in headless Chrome against a standalone server on port 3140
  (stopped afterwards): default, the open menu, all items on, all off,
  only the worktree with the menu closed by Escape, vertical layout in
  dark, horizontal in light. An unreadable task file another worktree
  had at the time kept its full-id-and-worktree line with every item on.
- `yarn lint --force` and `yarn test --force` pass.

### Created item and rebase (second round)

- **The user's decision** (via the orchestrator, after PR #34 brought
  `createdAt` in format version 6): "rebase #33 and add a createdAt
  subtitle option". This overrides the definition's "no created date for
  now".
- Rebased onto `main` with #34. One conflict, in the task dialog: #34
  added a Created row and a small time component using the dialog's own
  date-time formatter, which this branch had moved to the board fields
  module so cards share it. Resolved by keeping #34's time component and
  its Created row, using the moved formatter, and dropping the
  dialog's copy. `AGENTS.md` merged without conflict (both texts kept).
  This branch's test fixture moved to version 6 with a `createdAt`. The
  other worker's task file (qiefWEAOkVmyHw32jtUpy) is exactly `main`'s.
- **Created** is one new subtitle item, right before Updated, off by
  default. It's drawn like Updated by one shared component: the day in
  the viewer's locale and time zone, and on hover which date it is and
  the time ("Created …" / "Updated …"), since the two look alike. The
  item-list test and `AGENTS.md`'s card subtitle text cover it.
- **Migrated tasks all show Nov 20, 2025** (20 Nov 2025 in an en-GB
  locale): every task from before version 6 reads the migration constant
  as its `createdAt`, so Created only tells tasks apart for version 6
  files.
- This task file was upgraded to version 6 with the migration constant,
  as the task-files skill says.
- Checked again in headless Chrome (port 3140, stopped afterwards):
  Created is listed between Status and Updated, off at the start, and
  shows on every card when turned on. `yarn lint --force` and
  `yarn test --force` pass.

### Adding an item: one definition

To show it, a temporary Related item (how many related tasks a task
lists) was added to the list of subtitle items, and nothing else:

```tsx
  related: defineSubtitleItem({
    name: 'Related',
    valueOf: (task) =>
      task.content.related.length > 0 ? task.content.related.length : undefined,
    render: (count) => `${String(count)} related`,
    place: 'start',
  }),
```

`yarn lint` passed, the menu listed Related between Areas and Worktree,
and turning it on showed "2 related" on cards that list tasks and
nothing on the others. It was then removed (never committed). The one
test that pins the item list's order would need the new id too; that's
the test's job, not wiring.

### Decisions

- Items sit 8px apart (today's icon-to-id gap was 6px), so the more
  items there are, the easier they are to tell apart. The default
  subtitle otherwise looks as before.
- The left items wrap onto more lines when a card is too narrow, rather
  than overflowing; the worktree keeps at least 3rem, and is the part cut
  short.
- PR is plain text "#16" (with "Pull request #16" on hover): the card is
  one button, so it can't hold the link; the task dialog has it.
- Areas are comma-separated plain text (hover: "Areas: …"), lighter than
  the dialog's pills on a small line.
- The menu has no marks for Status and Type: an item names what's shown,
  not one of its values.
- The temporary item was shown in this report rather than committed and
  reverted, so the branch has no commit with a failing test.
