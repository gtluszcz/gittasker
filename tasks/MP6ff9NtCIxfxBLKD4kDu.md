---
title: Add the task type in format version 5
version: 5
type: feature
status: finished
updatedAt: 2026-10-25T14:18:43.008Z
summary: >-
  Added task file format version 5 with a required `type` (`feature`,
  `chore` or `fix`; `TYPES`, `parseV5`, `migrateV4` in
  `packages/filesystem/src/content.ts`); v1–v4 files migrate as `feature`.
  `TaskContentDto.type` carries it to a plain-text Type row after Status in
  the task dialog. The `task-files`, `managing-tasks` and `working-on-tasks`
  skills and `AGENTS.md` describe v5 and the v2–v4 → v5 upgrade on edit;
  no other task file was upgraded.
areas: [filesystem, server, web, repo]
related: [Co5BnM6xPicm38k8BWrO0, WAYokfVCn1rvnUELEGKS9]
pr: 20
---

## Definition

### Goal

Every task says what kind of work it is: a `feature`, a `chore` or a
`fix`. This needs a new task file format version, 5, with a `type` field.
Files from older versions are read as features.

### Context

- The format is defined in `packages/filesystem/src/content.ts`: one type
  per version (`ContentV1`…`ContentV4`), listed in `Versions`, with a parser
  per version in `PARSERS` and a migration per step in `MIGRATIONS`; the
  comment on `Versions` says how to add a version, and the compiler flags a
  missing piece. The tests are in
  `packages/filesystem/src/content.vi.test.ts`.
- The parsed content travels to the web as `TaskContentDto` in
  `packages/server/src/messages.ts` (shared with `web`, no Node imports).
- The task dialog (`packages/web/src/components/TaskDialog.tsx`, task
  `Co5BnM6xPicm38k8BWrO0`) lists a task's fields as labelled rows in its
  narrow column (`TaskFields`).
- The rules for writing task files are in the `gittasker` plugin's skills,
  `plugins/gittasker/skills/` (see `AGENTS.md`, "Task skills"): the format,
  the fields and the "Older versions" upgrade rule in `task-files`,
  creating tasks in `managing-tasks`, and keeping the frontmatter current
  in `working-on-tasks`. The skills are for any project.
- `AGENTS.md`, "Task file format versions", describes every version and
  how this repo's tasks were upgraded.
- Task `WAYokfVCn1rvnUELEGKS9` (definition template) also edits
  `task-files` and `managing-tasks`. Whichever lands second rebases on the
  other; neither depends on the other.

### User's decisions

- The user's request: "i'd like to add a type to the tasks "feature",
  "chore", "fix", it should be new content version, all past should be
  assumed as features during migration."
- The user permits format version 5 for this, and only for `type`.
- `type` is **required** in version 5: a v5 file without it, or with any
  other value, can't be parsed.
- **Existing files are left as they are**; they're read as `feature`. An
  agent that edits a v2, v3 or v4 file upgrades it to v5 in the same edit
  and sets its real type then (a v2 or v3 file also gets the v4 fields, as
  today). Version 1 files stay version 1.
- The dashboard shows the type **in the task dialog only**, as a row in the
  narrow column. The cards don't change.

### What to do

1. **Format version 5** in `content.ts`:
   - `TYPES = ['feature', 'chore', 'fix'] as const` and a `Type` type, like
     `STATUSES`, with a comment on what each means: a `feature` adds or
     changes what the product does, a `fix` corrects something that's
     wrong, a `chore` is work on tooling, docs, dependencies, agent skills
     or the repo that doesn't change what the product does (my wording;
     refine it if needed).
   - `ContentV5`: version 4's fields plus `type: Type`; `parseV5` with a
     `parseType` that returns `Missing type` or `Invalid type: "…"`
     errors like `parseStatus`; `migrateV4` setting `type: 'feature'`;
     add them to `Versions`, `PARSERS` and `MIGRATIONS`.
2. **Tests** in `content.vi.test.ts`: a v5 file parses; a missing or
   unknown `type` is an error; v1–v4 files migrate with `type: 'feature'`.
3. **Wire type:** add `type` to `TaskContentDto` in `messages.ts`, as
   `'feature' | 'chore' | 'fix'` (`TaskTypeDto`, like `TaskStatusDto`).
   Check the server compiles with the new content.
4. **Task dialog:** a Type row in `TaskFields`, right after Status, showing
   the label (`Feature`, `Chore`, `Fix`) as plain text (my default: no
   color or icon, so it doesn't compete with the status).
5. **Skills** (`plugins/gittasker/skills/`):
   - `task-files`: the current version is 5; `type` in the example
     frontmatter and in the field list (required since version 5, the
     three values and what each means); "Older versions": editing a v2,
     v3 or v4 file upgrades it to v5 (setting `type`, plus the v4 fields
     for v2/v3); "Creating a task file" writes v5.
   - `managing-tasks`: choosing the type when writing a task.
   - Check `working-on-tasks` and `orchestrating-tasks` for anything that
     names version 4.
   - Validate with `claude plugin validate .` (see `AGENTS.md` for which
     warnings to ignore).

### Out of scope

- Upgrading or editing any existing task file (the user's decision);
  this task's own file is upgraded to v5 when the worker edits it, like
  any other.
- Showing the type on the cards, filtering or grouping by type.
- Any other format change.

### Docs

- `AGENTS.md`, "Task file format versions": version 5 and `type`, the
  migration to `feature`, that this repo's files were not upgraded, and the
  upgrade-on-edit rule (v2–v4 → v5). Also the `web` note: the dialog's
  Type row.

### Done when

- A version 5 file with `type: feature`, `chore` or `fix` parses; one
  without `type`, or with another value, is an unreadable file with a clear
  error.
- v1–v4 files parse as before, with `type: 'feature'`.
- `TaskContentDto` has `type`, and the task dialog shows it after Status.
- The skills and `AGENTS.md` describe version 5 and the upgrade rule, and
  `claude plugin validate .` passes (apart from the warnings `AGENTS.md`
  says to ignore).
- No existing task file other than this one was changed.
- `yarn lint`, `yarn test` and the web's type check
  (`npx tsc -p tsconfig.app.json --noEmit` in `packages/web`) pass.

## Report

### Summary

Finished. Format version 5 with a required `type` is in, wired through to
the task dialog, and the skills and `AGENTS.md` describe it. All checks
pass; PR #20.

### What was done

- `packages/filesystem/src/content.ts`: `TYPES` / `Type` (with what each
  kind means), `ContentV5`, `parseV5` (with `parseType`: `Missing type`,
  `Invalid type: "…"`), `migrateV4` (`type: 'feature'`), added to
  `Versions`, `PARSERS` and `MIGRATIONS`.
- Tests: `content.vi.test.ts` (a v5 file parses; each type; missing,
  empty, unknown, wrong-case and non-text types are errors; a v5 file
  still needs the v4 fields; v1–v4 files come out as v5 features;
  `migrateV4`; the unknown-version test now uses 6), and the fixtures in
  `task.vi.test.ts` and `web/src/projectStore.vi.test.ts`.
- `packages/server/src/messages.ts`: `TaskTypeDto` and
  `TaskContentDto.type`.
- Web: `typeLabel` in `web/src/taskStatus.ts`; a Type row right after
  Status in `TaskFields` (`TaskDialog.tsx`), plain text.
- Skills: `task-files` (current version 5, `type` in the example and the
  field list, the v2/v3/v4 → v5 upgrade rule, creating writes v5),
  `managing-tasks` (choosing the type), `working-on-tasks` (upgrade rule,
  check `type`). `orchestrating-tasks` names no version; unchanged.
- `AGENTS.md`: version 5 in "Task file format versions" (not upgraded in
  this repo, upgrade on edit), the dialog's Type row and `typeLabel`.
- This file was upgraded to v5 (`type: feature`); no other task file was
  changed. Every file in `tasks/` parses with the new parser.
- Checks: `yarn lint`, `yarn test`, `npx tsc -p tsconfig.app.json
  --noEmit` in `packages/web`, `claude plugin validate .` (only the
  expected `version` warning).

### Decisions

- `parseV5` is written out in full like `parseV4` (no reuse), matching the
  file's one-parser-per-version style; the field order checks `type` last,
  so a v5 file missing both `summary` and `type` reports `Missing summary`.
- `type` sits right after `version` in the skill's example frontmatter.
- `typeLabel` lives in `taskStatus.ts` next to the status labels, rather
  than a new file.
- In the skills, a request mixing kinds of work is "usually several tasks;
  if it stays one, pick the kind of its main change" (my wording).

### Key findings

- The worktree had no `node_modules`, so `npx vitest` silently resolved to
  the main checkout's packages; run `yarn install` in a fresh worktree
  first.
