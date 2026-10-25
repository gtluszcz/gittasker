---
title: Add updatedAt to task files and use it for the latest copy
version: 3
status: finished
updatedAt: 2026-10-25T09:56:19.983Z
---

Add a new frontmatter field, `updatedAt`, that whoever edits a task file
sets to the current time on **every** update, and use it instead of the
file's modification time to pick the latest copy of a task.

**Why.** The board shows each task once, from the copy with the newest
`lastModified` (file mtime; `packages/web/src/projectSelectors.ts`, the
"Latest snapshot" rule in `AGENTS.md`). Creating a worktree checks out every
task file fresh, so its untouched copies get the newest mtime and win over
real edits in other worktrees. Seen live: a theme task in progress showed as
`backlog` for minutes after another worker's worktree was created. A
timestamp inside the file travels with its content through git, so an
untouched copy keeps the old one.

**The field (user's request): `updatedAt`, populated with
`new Date().toISOString()` on each update to the file.**

```markdown
---
title: …
version: 3
status: in_progress
updatedAt: 2026-10-25T10:42:07.123Z
---
```

- The format: UTC ISO 8601 with milliseconds and `Z`, exactly what
  `new Date().toISOString()` gives. Unquoted is fine: the `yaml` package
  (YAML 1.2 core schema) parses it as a string. Check that and keep it a
  string.
- Set on creation and on every change to the file (status, definition,
  report), by whoever writes it.

**Format version 3 (the user's decision; approved for this task only).** Follow the
comment on `Versions` in `packages/filesystem/src/content.ts`:

- `ContentV3`: v2 plus `updatedAt`. Required in v3 files; a missing or
  invalid value (not a string that `Date` parses to the same ISO string) is
  a parse error, like a bad `status`.
- `migrateV2`: a v2 file has no `updatedAt`, so the migrated content has
  `updatedAt: null` (type `string | null` in the latest content). Don't
  invent a time in the migration; it stays pure.
- `TaskContentDto` (`server/src/messages.ts`) gets `updatedAt: string |
  null`.

**Picking the latest copy (`projectSelectors.ts`):** compare copies by
`updatedAt` when the copy has one and parses, otherwise by `lastModified`
(v1/v2 files, and broken files, which have no content). Keep the tie-break
by worktree path. Update the comments, the "Latest snapshot" bullet in
`AGENTS.md`, and the board card if it shows a time (it doesn't today; no
need to add one).

**Who writes it:** the app is read-only and never writes task files. Agents
do, so the rule goes into the `task-files` skill
(`.claude/skills/task-files/SKILL.md`):

- New tasks are written as version 3 with `updatedAt`.
- Every edit to a v3 task file also sets `updatedAt` to the current time.
  Give the command, e.g. `node -e "console.log(new Date().toISOString())"`.
- **Existing v2 tasks: upgrade on the next edit (user's decision).** An
  agent that edits a v2 task file (e.g. setting it to `in_progress`)
  changes it to `version: 3` and adds `updatedAt` in the same edit. This
  lifts the skill's "never upgrade an existing task file's version" rule
  for v2 → v3 only: v1 files stay v1, and any later version still needs the
  user. Untouched v2 files keep falling back to mtime.
- This task's own file is v2, so upgrade it as you work, following the new
  rule.

**Out of scope:** enforcing the field with a hook or a lint, and showing
the time in the UI. List them under Follow-ups if useful. No new tests
beyond what the format code already has (the user: "no tests for now"),
but keep the existing `content` tests passing and update them for v3 where
the latest type changes.

**Docs:** `AGENTS.md` (format versions, "Latest snapshot"), the
`task-files` skill (format section, the `updatedAt` rule, the example).

Done when:

- A v3 file with `updatedAt` parses; a v3 file without it, or with a bad
  value, shows as a broken task with a clear error.
- v1 and v2 files still parse, with `updatedAt: null`.
- With two worktrees holding the same v3 task, the copy with the newer
  `updatedAt` wins even when the other copy's mtime is newer (e.g. after
  `touch`).
- The `task-files` skill tells agents to write v3, to set `updatedAt` on
  every edit, and to upgrade a v2 task to v3 when they edit it.
- `yarn lint`, `yarn test` and the web's real type check
  (`npx tsc -p tsconfig.app.json --noEmit` in `packages/web`) pass.

## Report

### Summary

Done. Task file format version 3 adds a required `updatedAt` (exactly
`new Date().toISOString()`), and the board picks the latest copy of a task
by `updatedAt`, falling back to the file's mtime. The `task-files` skill
tells agents to write v3, to set `updatedAt` on every edit, and to upgrade
v2 tasks to v3 when they edit them. This file was upgraded to v3 that way.

### What was done

- `packages/filesystem/src/content.ts`: `ContentV3` (v2 + `updatedAt:
  string | null`), `parseV3` (a missing value fails with "Missing
  updatedAt"; anything that isn't a string whose `new Date(s).toISOString()`
  gives back the same string fails with "Invalid updatedAt: … (expected e.g.
  2026-10-25T10:42:07.123Z)"), `migrateV2` (`updatedAt: null`), added to
  `Versions`, `PARSERS` and `MIGRATIONS`.
- `packages/filesystem/src/content.vi.test.ts`, `task.vi.test.ts` and
  `packages/web/src/projectStore.vi.test.ts`: existing tests updated for v3
  as the latest version (the first parse test now uses a v3 file; v1/v2
  expect `updatedAt: null`; "unknown version" uses 4). No new test cases.
- `packages/server/src/messages.ts`: `TaskContentDto.updatedAt: string |
  null`. No server code changes (`serializeTask` passes the content through).
- `packages/web/src/projectSelectors.ts`: `taskUpdatedAt(task)` (the
  `updatedAt` in ms if the copy parsed and has one, otherwise
  `lastModified`), used both to pick the winning copy and to sort the tasks.
- `AGENTS.md`: format versions bullet (v3, `updatedAt`, the v2 → v3 upgrade
  rule) and the Latest snapshot bullet. After rebasing onto main (PR #13),
  also rewrapped the collapse-columns sentence in the `web` note to 80
  columns (the user's request; wording unchanged).
- `.claude/skills/task-files/SKILL.md`: v3 example, `updatedAt` field with
  the `node -e` command, "set it on every edit", the v2 → v3 upgrade on edit
  (the only allowed upgrade; v1 stays v1), new tasks written as v3.

### Key findings

- `yaml` (YAML 1.2 core schema) parses an unquoted
  `2026-10-25T09:51:07.325Z` as a string, so no quoting is needed.
- Live check (throwaway repo with two worktrees in
  `scratchpad/updatedat/`, standalone server on port 3300, temp
  `DATA_DIR`, headless Chrome): `shared.md` with `updatedAt` 08:00 /
  `to_do` in the main checkout (touched last, so the newest mtime) and
  09:00 / `in_progress` in `wt2`. The board showed the `wt2` copy under
  In progress. A v2 task showed in Backlog; v3 files without `updatedAt`,
  or with `2026-10-25 10:00`, showed as unreadable with the errors above.
- The worktree had no `node_modules`, so Vitest resolved `@monorepo/*`
  through the main checkout's packages until `yarn install` ran here.

### Decisions

- The sort within columns also uses `taskUpdatedAt`, so "newest first"
  matches the copy choice.
- `taskUpdatedAt` guards against an unparsable `updatedAt` even though the
  parser already rejects one, since the DTO is just a string.

### Follow-ups

- Enforce `updatedAt` on task-file edits (hook or lint): out of scope.
- Show the time on the board cards: out of scope.
- Content tests for v3 errors (missing/invalid `updatedAt`) and selector
  tests: skipped per "no new tests".
