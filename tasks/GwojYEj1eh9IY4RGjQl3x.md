---
title: Add task status in format version 2
version: 4
status: finished
updatedAt: 2026-10-25T11:16:24.960Z
summary: >-
  Format version 2 adds the required `status` (version 1 files migrate as
  `finished`), with the wire DTO, a status badge on the dashboard and the
  `task-files` skill updated.
areas: [filesystem, server, web, repo]
related: [wwpCeO5O8T1S8DA5dLKqp, cB6V5JxJlh17qt3YF0ll0]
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

## Report

### Summary

Format version 2 with a required `status` field is in place: parser,
migration from version 1 (`status: finished`), wire DTO, a status badge in the
web, tests and the updated `task-files` skill. `yarn lint` and `yarn test`
pass.

### What was done

- `packages/filesystem/src/content.ts`: `STATUSES`, `Status`, `ContentV2`,
  `parseV2`, `migrateV1`; `Versions` is now `[ContentV1, ContentV2]`. The
  title check moved into a shared `parseTitle` helper used by both parsers.
  Errors: `Missing status` (absent or empty), `Invalid status: <json>`
  (anything not in the list, matched case-sensitively).
- `packages/server/src/messages.ts`: `TaskContentDto.status` of the new
  `TaskStatusDto` union. `serialize.ts` needed no change; it assigns the
  parsed content to the DTO, so the compiler checks the two unions match.
- `packages/web/src/App.tsx`: a coloured status badge before each task's
  title.
- `packages/filesystem/src/content.vi.test.ts`: version 2 parsing (each
  status, missing title, missing/empty status, unknown status), version 1
  migration through `parseContent` and directly via `migrateV1`; existing
  version 1 expectations now expect the migrated version 2 shape, and the
  "unknown version" case uses 3. `task.vi.test.ts` updated the same way.
- `.claude/skills/task-files/SKILL.md`: current version is 2, example has
  `status`, each status explained, set `in_progress`/`finished` while
  working, new tasks start as `backlog` or `to_do`, never upgrade an existing
  task's version.

### Decisions

- `TaskStatusDto` is spelled out in `messages.ts` instead of imported from
  `content.ts`, because `messages.ts` is shared with the web and `content.ts`
  pulls in `yaml`. The serializer keeps them in sync at compile time.
- A `status` key in a version 1 file is ignored; the migration always gives
  `finished`.
- Badge labels: Backlog, To do, In progress, Finished.

### Follow-ups

- The `orchestrating` skill could tell the orchestrator to choose `backlog`
  or `to_do` explicitly when it creates a task, now that the `task-files`
  skill asks creators to follow their manager's choice.
