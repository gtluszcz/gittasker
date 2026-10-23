---
title: Add task status in format version 2
version: 1
---

Add task file format version 2, which adds a `status` field to the
frontmatter, and teach agents to keep it up to date. The user has approved
this new version.

- **Field:** `status` is one of `backlog`, `to_do`, `in_progress`,
  `finished`. It is required in version 2; a missing or unknown value is a
  parse error, like a bad `title`.
- **Format:** in `packages/filesystem/src/content.ts`, add `ContentV2`
  (version 1's fields plus `status`), its parser, and the migration from
  version 1. Follow the steps in the comment on `Versions`. Migrated version 1
  tasks get `status: finished`, so every version 2 task has a status. Files on disk stay as they are; don't rewrite
  existing task files.
- **Wire and web:** add `status` to the task DTO in
  `packages/server/src/messages.ts` and show it next to each task in the web.
- **Skill:** update `.claude/skills/task-files/SKILL.md`:
  - The current version is 2; the example frontmatter includes `status`.
  - Explain each status: `backlog` (not planned yet), `to_do` (ready to be
    picked up), `in_progress` (an agent is working on it), `finished` (done).
  - A new task is created with `backlog` or `to_do`, as its creator was told.
  - The agent working on a task sets `in_progress` when it starts and
    `finished` when the work is done, keeping the status current like the
    report.
  - Never upgrade an existing task file's version, not even your own task's.
    A version 1 task stays version 1 and has no status to update; only tasks
    created after this change are written as version 2.
- **Tests:** extend `content.vi.test.ts`: version 2 parsing (valid, missing
  status, unknown status) and the migration from version 1.

Done when `yarn lint` and `yarn test` pass and the dashboard shows each task's
status.
