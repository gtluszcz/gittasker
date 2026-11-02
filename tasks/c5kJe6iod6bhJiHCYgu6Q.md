---
title: Show the type icon and a short id under each card's title
version: 5
type: feature
status: finished
updatedAt: 2026-11-02T18:32:27.970Z
summary: >-
  Board cards now show the title, then a subtitle with the type's icon
  (the Type columns' icon and colour, from the same table), the id's first
  8 characters (full id on hover) and the worktree folder on the right,
  which is what truncates when space runs out. Unreadable-file cards keep
  the full id and no icon.
areas: [web]
related: [BMUN33ZUZpUOTgKpmjAsM]
pr: 30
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

## Report

### Summary

Every task card on the board now shows its title, then a subtitle with
the type's icon, the first 8 characters of the id and, on the right, the
worktree's folder name. Unreadable-file cards are unchanged. Checked in
a browser in both layouts and both themes. Finished, in PR #30.

### What was done

- The card subtitle starts with the task type's 16px icon in its colour,
  taken from the same type-to-icon table and mark component the Type
  columns and section labels use (no second mapping), then the id's
  first 8 characters in the same monospace style as before. Hovering the
  short id shows the full id; hovering the icon shows the type's name,
  and screen readers read the type's name before the id. The worktree
  folder stays on the right, with its full path on hover.
- Old task files without a type are read as features, so they show the
  Feature icon (nothing special-cased in the web).
- Cards for unreadable files keep the full id and no icon.
- `AGENTS.md`'s description of the cards matches the new subtitle.

### Decisions

- The icon and short id never shrink: on a narrow card the worktree
  folder name is the one that gets cut short with an ellipsis (before,
  both halves truncated, which would cut an 8-character id down to 6).
- The subtitle's items are centred vertically instead of aligned on the
  text baseline, so the 16px icon lines up with the 12px text; on
  unreadable-file cards both items are text of the same size, so they
  look the same as before.
- The type's name is shown as a tooltip on the icon and as screen-reader
  text, since the icon itself is hidden from assistive technology.

### Key findings

- Verified with headless Chrome against a server on port 3121 (stopped
  afterwards): horizontal and vertical layouts, Light and Dark themes,
  and a 480px-wide window. No unreadable task file was on hand to look
  at, but that card's markup is unchanged apart from the centring.
