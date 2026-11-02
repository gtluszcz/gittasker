---
title: Show the type icon and a short id under each card's title
version: 5
type: feature
status: in_progress
updatedAt: 2026-11-02T18:27:45.064Z
summary: >-
  Change the board's task cards to show the title on top and, below it, a
  subtitle with the task type's icon and the first 8 characters of the
  task id.
areas: [web]
related: [BMUN33ZUZpUOTgKpmjAsM]
---

## Definition

### Goal

Make cards quicker to scan: the type is visible on each card at a glance,
and the long id stops taking up the card's second line.

### Context

- Today a card shows its title, and below it one line with the full task
  id (21 characters, monospace) on the left and the worktree's folder
  name on the right.
- Each task type has a 16px icon in its own colour (BMUN33ZUZpUOTgKpmjAsM):
  a ribbon badge for Feature, a ladybug for Fix, a wrench for Chore. They
  show in Type column headers and section labels; cards don't show the
  type yet (that task listed it as a follow-up).
- Cards for files that can't be parsed (the strip above the board) use
  the same second line, but have no type.

### User's decisions

- "Title up top, and then in the subtitle: type icon, first 8 characters
  of the id."

### Behaviour

- A card shows the title on top, as now. Below it, the subtitle starts
  with the task type's icon, the same icon and colour as in the Type
  columns (16px), followed by the first 8 characters of the task id, in
  the same monospace style as the id today.
- Hovering the short id shows the full id (my default). The task dialog
  still shows the full id.
- The worktree's folder name stays on the right of the subtitle, as now
  (my default).
- Old task files without a type show the Feature icon, since they're
  read as features.
- Cards for unreadable files have no type: they keep today's second line
  (my default).
- The same in both layouts and both themes; the card stays one button
  that opens the task dialog, with its focus and hover behaviour
  unchanged.

### Out of scope

- The type in the task dialog.

### Docs

- `AGENTS.md`'s description of the cards matches the new subtitle.

### Done when

- Every card on the board shows title, then type icon, short id and
  worktree folder, in both layouts and both themes.
- `yarn lint` and `yarn test` pass.
