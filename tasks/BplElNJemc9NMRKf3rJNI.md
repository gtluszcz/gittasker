---
title: Group each board column's tasks by the day they were updated
version: 5
type: feature
status: finished
updatedAt: 2026-11-02T14:17:07.426Z
summary: >-
  Every status column of the board, in both layouts, now groups its cards
  by the local calendar day of updatedAt, newest day first, under a small
  quiet date label in the viewer's locale (dateStyle medium, e.g. "Oct 25,
  2026", no Today/Yesterday); card order and counts are unchanged. The
  grouping is pure, tested selector logic, with TZ pinned in the web's
  Vitest config.
areas: [web]
related: [DoRZimJcK0L0y2FVX317e, wkSsgh5zllCPz63davoV1, Ty2fFZjgmfhgvo86ebvhA]
pr: 25
---

## Definition

### Goal

Make it easy to see when the tasks in a column were last worked on. Today
each status column is one long list of cards sorted by `updatedAt`, newest
first, with nothing showing where one day ends and the next begins. A
second level of grouping, by day, inside each column shows that at a
glance.

### Context

- The project page shows one kanban board for the whole project
  (DoRZimJcK0L0y2FVX317e): one column per status, with a count, and cards
  sorted newest `updatedAt` first, then by id. Files that can't be parsed
  are error cards in a strip above the board, not in the columns.
- The board has two layouts, horizontal and vertical
  (wkSsgh5zllCPz63davoV1); in the vertical one each card takes a full row
  (Ty2fFZjgmfhgvo86ebvhA). Empty columns collapse, and the user can
  collapse or expand a column by hand.
- The task dialog already shows `updatedAt` in the viewer's locale and
  time zone.
- Version 1 and 2 task files have no real `updatedAt`: they read as the
  fixed migration time (2026-10-25T09:59:31.862Z), so they all fall on
  that day. That's expected.

### User's decisions

- "Tasks inside a column should be grouped by their date, with a small
  label separating tasks updated on a given date."

### Behaviour

- In every status column, cards are grouped by the calendar day of their
  `updatedAt`. Each group starts with a small, quiet label naming the day
  (it must read as a separator, not compete with the card titles), followed
  by that day's cards.
- Groups are ordered newest day first; within a day, cards keep today's
  order (newest `updatedAt` first, then by id). So the cards' overall
  order doesn't change, only the labels are added.
- The day is the one in the viewer's local time zone, as in the task
  dialog (my default).
- The label is the date in the viewer's locale, with the year, e.g.
  "Oct 25, 2026" (my default). No "Today" / "Yesterday" (my default, so a
  label never goes stale while the page stays open overnight).
- A column whose cards are all from one day still shows that day's label
  (my default, so every column reads the same way).
- Works the same in the horizontal and the vertical layout. In the
  vertical layout the label spans the full width above that day's rows.
- Labels update live: when a task is edited and its `updatedAt` moves to
  another day, it moves to that day's group (creating the group if
  needed), and a group whose last card leaves disappears.
- Unchanged: column counts (cards, not groups), collapsing (a collapsed
  column shows no labels), the broken-files strip (no grouping), cards
  opening the task dialog, and the theme colours (light and dark).

### Out of scope

- Grouping by anything other than the day, or letting the user switch the
  grouping off. A toolbar control for that can be a follow-up.
- Collapsing individual day groups.

### Docs

- The dashboard description in `AGENTS.md` (the board's columns and
  cards) mentions the day groups and their labels.

### Done when

- On a project whose tasks were updated on several days, each column shows
  its cards under date labels, newest day first, in both layouts and both
  themes.
- Editing a task's file so its `updatedAt` is on another day moves its card
  to that day's group without a reload.
- Counts, collapsing, the broken-files strip and the task dialog behave as
  before.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

Done: every status column, in both layouts, groups its cards under a small
date label per local day of `updatedAt`, newest day first. Lint and tests
pass; PR #25 is open for review.

### What was done

- The board selector now gives each column its tasks grouped by local day
  as well (`days`), next to the flat, unchanged `tasks` list that the count
  uses. Grouping walks the already sorted tasks and starts a new group
  wherever the day changes, so the cards' overall order is exactly as
  before.
- Both column layouts render the groups the same way: a small,
  `label-secondary`, 12px label (a `<time>` with the `YYYY-MM-DD` day as
  `dateTime`) above each day's list of cards, and a wider gap between
  groups than between cards. In the vertical layout the label spans the
  full width like the cards.
- The label is the local day formatted with the viewer's locale,
  `dateStyle: 'medium'` (the task dialog uses the same style), e.g.
  "Oct 25, 2026"; no Today/Yesterday.
- Tests for the local day and the grouping (day boundaries around local
  midnight, ties by id, empty columns, one-day columns). The web's Vitest
  config pins `TZ` to Europe/Warsaw so the results don't depend on the
  machine (verified on a machine in EET, where the boundary cases would
  otherwise fail).
- `AGENTS.md` describes the day groups.

### Decisions

- Grouping is computed in the memoized board selector rather than in the
  components, so it's computed once per change of the worktrees and
  tested as pure logic. Its result depends on the time zone at the time
  it runs; a time zone change while the page is open shows after the next
  task change. Acceptable for a dashboard.
- Labels are `label-secondary` rather than `label-tertiary`: tertiary
  (30% opacity) is too faint for text, and the smaller size and normal
  weight already keep the label quieter than the column headers and card
  titles.
- A card that moves to another day's group is remounted (groups are
  separate lists). Nothing visible changes; the dialog still finds the
  card again to give the focus back.
- The time zone is pinned for tests through the Vitest config's `env`,
  since the web package has no Node types (`process`) in its sources.

### Follow-ups

- Not checked in a real browser in this session (no browser available to
  the worker): the orchestrator or user should look at both layouts, both
  themes, and a collapsed column.
- `AGENTS.md` still says "No tests exist yet" under Conventions, which is
  outdated.
