---
title: Show one task per row in the vertical board layout
version: 5
type: feature
status: finished
updatedAt: 2026-10-25T16:30:56.225Z
summary: >-
  In the vertical board layout, each status column now lists its cards one
  per row, full width: `VerticalColumn`'s `<ul>` in
  `web/src/pages/Dashboard.tsx` is `space-y-2` (like the horizontal column)
  instead of the responsive grid. `TaskCard` and the broken-files strip are
  unchanged; `AGENTS.md` "Two layouts" updated.
areas: [web]
related: [wkSsgh5zllCPz63davoV1, F3BoixDwjL4d9fjXDS8Nn]
pr: 24
---

## Definition

### Goal

In the vertical layout, a status column with many tasks (Finished, for
example) shows its cards in a grid of several columns, which is hard to
scan. Each column should list its tasks one per row, top to bottom, like a
list.

### Context

- The board has two layouts (`AGENTS.md`, "Two layouts"); the vertical one
  is `VerticalColumn` in `packages/web/src/pages/Dashboard.tsx`, added by
  task `wkSsgh5zllCPz63davoV1`. Its cards are in
  `<ul className="grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-2">`.
- Both layouts render the same `TaskCard` (title, then id and worktree via
  `TaskMeta`); each card is one button that opens the task dialog.
- Task `F3BoixDwjL4d9fjXDS8Nn` once proposed one card per row together
  with restyled collapsed strips, and was cancelled before any work. This
  task takes only the one-per-row part.

### User's decisions

- The user's request: "showing one task per line in vertical layout, (no
  columns inside finished column e.g)".

### What to do

1. In `VerticalColumn`, list the cards in one column, each card the full
   width of the status column, with the same gap between them as today.
2. My default: the card itself stays as it is (`TaskCard` is shared with
   the horizontal layout and doesn't change). If the title and the meta
   line look sparse at full width, putting the meta on the same row as the
   title on wide screens is a follow-up, not part of this task.

### Out of scope

- The horizontal layout, the collapsed strips, the toolbar.
- Any change to `TaskCard`'s content.

### Docs

- `AGENTS.md`, "Two layouts": the vertical layout lists cards one per row
  (today it says "cards in a responsive grid").

### Done when

- In the vertical layout, every status column shows one card per row, at
  any window width.
- The horizontal layout looks as before.
- `yarn lint`, `yarn test` and the web's type check
  (`npx tsc -p tsconfig.app.json --noEmit` in `packages/web`) pass.

## Report

### Summary

The vertical layout's status columns list their cards one per row, full
width, instead of a responsive grid. One class change in `VerticalColumn`
and the matching line in `AGENTS.md`.

### What was done

- `packages/web/src/pages/Dashboard.tsx`, `VerticalColumn`: the cards'
  `<ul>` is `space-y-2` instead of
  `grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-2`. Each
  `TaskCard` `<li>` is a block, so it takes the column's full width at any
  window width; the gap stays 0.5rem.
- `AGENTS.md`, "Two layouts": "cards in a responsive grid" is now "one
  full-width card per row".

### Decisions

- `space-y-2` rather than `grid gap-2`: it's what the horizontal column's
  list already uses, so both layouts list cards the same way.
- `TaskCard` unchanged (orchestrator's default). The broken-files strip
  above the board keeps its grid: it's shared by both layouts and out of
  scope.

### Follow-ups

- If full-width cards look sparse on wide screens, put the meta line
  (id, worktree) on the title's row there (the task's own follow-up idea).
- The broken-files strip still uses the multi-column grid in the vertical
  layout; making it one per row too would be a separate decision.

