---
title: Parse task files in filesystem
version: 4
status: finished
updatedAt: 2026-10-25T11:16:24.960Z
summary: >-
  `Task` parses its file into content or an error (YAML frontmatter, then
  migrations up to the latest version). The dashboard shows a task's title, or
  its error.
areas: [filesystem, server, web]
related: [cB6V5JxJlh17qt3YF0ll0]
---

Make `Task` in `packages/filesystem/src/task.ts` parse its file instead of
holding the raw text.

Task file format (see task `cB6V5JxJlh17qt3YF0ll0`): Markdown with YAML
frontmatter. The frontmatter has `title` and `version`; the body is the task
description.

- **Parse:** on every sync, `Task` parses the file. Parsing either succeeds or
  fails (missing or invalid frontmatter, missing `title`, unknown `version`,
  and so on).
- **Migrate:** a file that parses may still be in an older format version. Run
  it through migrations, one version at a time, up to the latest format.
  Migration happens in memory only; the file on disk stays as it is.
- **Result:** `Task` holds `content: Content | Error`, where `Content` is the
  parsed, migrated task in the latest format (`title`, `version`,
  `description`) and `Error` says why parsing or migration failed. Keep
  `changed` events firing as they do today.
- **Wire:** update `TaskDto` in `packages/server/src/messages.ts` and the web
  so both cases reach the dashboard; a broken task file should show its error
  rather than disappear.
- **Tests:** add `*.vi.test.ts` tests for parsing (valid, each failure case)
  and for migrating an older version.

## Report

### Summary

Done. `Task` parses its file into `Content | Error` (frontmatter via `yaml`,
then in-memory migrations up to the latest version, then validation). Both
cases reach the dashboard: a valid task shows its title, a broken one shows
its error. `yarn lint` and `yarn test` pass.

### What was done

- `packages/filesystem/src/content.ts`: `parseContent(text)` returns
  `Content | Error` in three steps:
  - `parseRaw`: frontmatter between `---` lines at the top of the file (BOM
    and CRLF allowed), parsed as YAML; must be a mapping with an integer
    `version`.
  - `migrate(raw, migrations = MIGRATIONS, latest = LATEST_VERSION)`: applies
    `migrations[n]` (version `n` → `n + 1`) one step at a time. Fails on a
    version below 1 or above latest, a missing migration, a migration that
    throws, or one that doesn't produce exactly `n + 1`. Pure; the file on
    disk is never touched.
  - `validate`: checks the latest format (`title` must be non-empty text) and
    builds `Content`.
- `packages/filesystem/src/task.ts`: `Task.content: Content | Error`, re-parsed
  on every sync. `changed` still fires when the text or mtime changes (the raw
  text is kept in a private field for that comparison).
- `packages/server/src/messages.ts`: new `TaskContentDto`; `TaskDto.content`
  is `{ ok: true; value: TaskContentDto } | { ok: false; error: string }`.
  `serialize.ts` maps `Error` to its message.
- `packages/web/src/App.tsx`: each task shows its title and id, or its id and
  the error in red.
- Tests: `packages/filesystem/src/content.vi.test.ts` (valid files, each
  failure case, migrating through a made-up multi-version history) and
  `task.vi.test.ts` (a `Task` parses its file, holds the error, re-parses on
  change).

### Key findings

- On macOS, `fs.watch` on a file can miss a write made right after the watcher
  starts. `task.vi.test.ts` keeps rewriting the file every 100 ms until
  `changed` fires so it doesn't flake.

### Decisions

- `Content` is `{ title, version, description }`. `description` is the whole
  body after the frontmatter, trimmed. The `## Report` split is only a
  writing convention in the skill, not something the code knows about. (I
  first split the body into definition and report, then removed the split
  when the user corrected this.)
- Added the `yaml` dependency (widely used, no dependencies) to `filesystem`.
  Using a real YAML parser means invalid frontmatter is caught properly
  rather than by a hand-rolled `key: value` parser.
- Format version 1 is the only version, so `MIGRATIONS` is empty. `migrate`
  takes the migrations and latest version as parameters so the tests can
  exercise migration with a made-up history.
- Errors are plain `Error`s with a short message (`Missing frontmatter`,
  `Invalid frontmatter: …`, `Missing version`, `Invalid version: …`,
  `Unknown version: N`, `Missing title`, `Invalid title: not text`).
- The wire uses an `ok` union rather than sending `Error` (which doesn't
  survive `JSON.stringify`).

### Follow-ups

- The web shows only the title; it doesn't render `description` yet.
- "Latest snapshot" across worktrees is still not implemented.
- In this worktree `node_modules/electron/path.txt` was missing after
  `yarn install` (see AGENTS.md gotcha); it doesn't affect lint or tests.
