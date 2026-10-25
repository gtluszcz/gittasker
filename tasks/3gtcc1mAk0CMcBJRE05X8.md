---
title: Add the cancelled task status
version: 4
status: finished
updatedAt: 2026-10-25T11:16:24.960Z
summary: >-
  Version 2 task files accept `status: cancelled` (added without a new version,
  the user's one-off decision), and the board shows it muted. The `task-files`
  skill says who may cancel a task.
areas: [filesystem, server, web, repo]
related: [GwojYEj1eh9IY4RGjQl3x, LwBAaXYC2ZAPK4PhgQOCW]
pr: 2
---

Add a fifth task status, `cancelled`, for tasks that won't be done: replaced
by another task, rejected, or no longer needed. Today such a task can only be
left as `backlog`, which looks like waiting work, or marked `finished`, which
looks like done work.

**Format (user's decision): extend version 2, no new version.** The user
approved this format change. `cancelled` becomes a valid `status` in version
2, so every existing version 2 task can be cancelled. No migration and no new
version; version 1 tasks still migrate to `finished`.

- `packages/filesystem/src/content.ts`: add `cancelled` to `STATUSES`. Update
  the comment on `Versions` (or near `STATUSES`) to say that widening an
  existing version's status list was a one-off user decision, so the next
  agent doesn't read it as a general rule.
- `packages/server/src/messages.ts`: add it to `TaskStatusDto`; the compiler
  keeps the two in sync through `serialize.ts`.
- `packages/web/src/App.tsx`: a label (`Cancelled`) and a muted badge style,
  e.g. grey with a strikethrough on the title, so cancelled tasks are clearly
  not active work.
- Tests: `content.vi.test.ts` parses `status: cancelled` in version 2.

**Skill (`.claude/skills/task-files/SKILL.md`):** explain `cancelled` with
the other statuses:

- It means the task won't be done.
- A worker never cancels its own task. If it thinks the task should be
  cancelled, it says so under Open questions and asks its manager.
- Whoever cancels a task (the user, or the orchestrator on the user's
  say-so) sets `status: cancelled` and adds a short `## Report` saying why
  and, if it was replaced, which task replaces it.

**Not part of this task:** changing other task files. Task
`LwBAaXYC2ZAPK4PhgQOCW` was replaced and is marked `finished` for lack of this
status; the orchestrator will switch it to `cancelled` after this is merged.

Done when a version 2 task with `status: cancelled` parses and shows as
cancelled on the dashboard, the skill explains it, and `yarn lint` and
`yarn test` pass.

## Report

### Summary

Version 2 task files now accept `status: cancelled`. The dashboard shows it
as a muted grey "Cancelled" badge with the title struck through. The
`task-files` skill explains the status and who may set it.

### What was done

- `packages/filesystem/src/content.ts`: added `cancelled` to `STATUSES`. The
  comments on `STATUSES` and `Versions` say that widening version 2's list was
  a one-off user decision, not a general rule.
- `packages/server/src/messages.ts`: added `cancelled` to `TaskStatusDto`.
- `packages/web/src/App.tsx`: `Cancelled` label, `bg-gray-100 text-gray-400`
  badge, and a grey `line-through` on the title of cancelled tasks.
- `packages/filesystem/src/content.vi.test.ts`: the "parses each status" test
  also covers `cancelled`.
- `.claude/skills/task-files/SKILL.md`: `cancelled` added to the status list,
  with the rule that a worker never cancels its own task and what whoever
  cancels a task writes.

### Key findings

- `serialize.ts` passes the parsed content straight through, so the compiler
  only checks that `Status` is assignable to `TaskStatusDto`. A status added
  only to the DTO wouldn't be flagged, but one added only to `STATUSES` would.

### Decisions

- Badge is lighter grey than `backlog` (`text-gray-400` vs `text-gray-600`)
  so the two don't look the same; the strikethrough goes on the title only,
  not the badge or id.
- Didn't touch `LwBAaXYC2ZAPK4PhgQOCW`, as instructed.

### Testing

- `yarn lint` and `yarn test` pass (34 filesystem tests). The dashboard
  wasn't run (no dev servers).
