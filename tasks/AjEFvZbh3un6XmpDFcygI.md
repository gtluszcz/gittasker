---
title: Show cancelled tasks' titles like any other
version: 4
status: in_progress
updatedAt: 2026-10-25T14:15:25.616Z
summary: >-
  Drop the muted, struck-through title of cancelled tasks
  (`text-label-tertiary line-through`) from the board's `TaskCard` in
  `web/src/pages/Dashboard.tsx`, and from the task dialog's title and
  related tasks in `web/src/components/TaskDialog.tsx`, so cancelled tasks
  look like every other task; the Cancelled column already says what they
  are.
areas: [web]
related: [3gtcc1mAk0CMcBJRE05X8, Co5BnM6xPicm38k8BWrO0]
---

Cancelled tasks are drawn differently from the others: their title is muted
and struck through (`text-label-tertiary line-through`). The board added
this with the cancelled status (task `3gtcc1mAk0CMcBJRE05X8`), and the task
dialog copied it (task `Co5BnM6xPicm38k8BWrO0`).

**The user's request:** "not crossing out the cancelled task titles, their
task cards should look like any other".

**What to change** (in `packages/web`):

- `src/pages/Dashboard.tsx`, `TaskCard`: the title always uses the normal
  title style (`text-label`, no `line-through`), in both board layouts.
  Remove the `cancelled` variable and its comment.
- `src/components/TaskDialog.tsx`, to match the card (my default; the
  dialog's own comment says it copies the card):
  - `TaskMain`: the title is always `text-label`, no `line-through`.
  - `RelatedTask`: a cancelled related task's title is `text-system-blue`
    like the others, no `line-through`.
  Remove the `cancelled` variables and their comments there too.

A cancelled task still shows its status: it sits in the Cancelled column,
and the dialog's Status row shows it. Nothing else changes.

**Docs:** check `AGENTS.md` for any mention of struck-through or muted
cancelled tasks and update it (none was found when this task was written).

**Out of scope:** any other change to how cancelled tasks or the Cancelled
column look.

Done when:

- A cancelled task's card looks like any other card, in both layouts.
- In the task dialog, a cancelled task's title, and a cancelled related
  task, look like any other.
- No `line-through` is left for cancelled tasks in `packages/web/src`.
- `yarn lint`, `yarn test` and the web's type check
  (`npx tsc -p tsconfig.app.json --noEmit` in `packages/web`) pass.

## Report

### Summary

Cancelled tasks' titles are no longer muted or struck through: the board's
cards and the task dialog draw them like any other task. Checks pass; a PR
is next.

### What was done

- `packages/web/src/pages/Dashboard.tsx`, `TaskCard`: the title is always
  `text-label` (both layouts share `TaskCard`); removed the `cancelled`
  variable and its comment.
- `packages/web/src/components/TaskDialog.tsx`: `TaskMain`'s title is
  always `text-label`, and `RelatedTask`'s title always `text-system-blue`;
  removed both `cancelled` variables and the comment.
- `AGENTS.md`: no mention of muted or struck-through cancelled tasks, so
  unchanged.

### Key findings

- No `line-through` is left anywhere in `packages/web/src`.
- A fresh worktree needs `yarn install` before `yarn lint` / `yarn test`
  (Yarn's node_modules state file is per checkout).

### Decisions

- Followed the definition's default for the dialog (match the card).
- Checks run: `yarn lint`, `yarn test --force`, and
  `npx tsc -p tsconfig.app.json --noEmit` in `packages/web`, all passing.
  No dev server was started.
