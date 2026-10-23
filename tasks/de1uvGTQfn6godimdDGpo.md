---
title: Parse task files in filesystem
version: 1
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

In progress. Parsing and migration are done in `filesystem` and tested. Next:
the wire format (`TaskDto`) and the web.

### What was done

- `packages/filesystem/src/content.ts`: `parseContent(text)` returns
  `Content | Error`, in three steps: `parseRaw` (frontmatter and version),
  `migrate` (one version at a time up to `LATEST_VERSION`), `validate` (the
  latest format: `title`).
- `packages/filesystem/src/task.ts`: `Task.content` is now `Content | Error`.
- Tests: `content.vi.test.ts`, `task.vi.test.ts`.

### Decisions

- `Content` is `{ title, version, description }`. `description` is the whole
  body after the frontmatter, trimmed. The `## Report` split is only a
  writing convention in the skill, not something the code knows about. (I
  first split the body into definition and report, then removed the split
  when the user corrected this.)
- Added the `yaml` dependency to `filesystem` for the frontmatter.
