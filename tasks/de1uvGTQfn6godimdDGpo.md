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
