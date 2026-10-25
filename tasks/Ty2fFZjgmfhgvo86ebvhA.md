---
title: Show one task per row in the vertical board layout
version: 5
type: feature
status: backlog
updatedAt: 2026-10-25T16:24:00.865Z
summary: >-
  In the vertical board layout, each status column lists its cards one per
  row, full width, instead of the responsive grid of cards
  (`grid-cols-[repeat(auto-fill,minmax(18rem,1fr))]` in `VerticalColumn`,
  `web/src/pages/Dashboard.tsx`). Nothing else about the layout changes.
areas: [web]
related: [wkSsgh5zllCPz63davoV1, F3BoixDwjL4d9fjXDS8Nn]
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
