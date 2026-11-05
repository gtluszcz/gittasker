---
title: Parse task files with a zod schema per format version
version: 8
type: chore
status: in_progress
updatedAt: 2026-11-05T11:43:40.419Z
createdAt: 2026-11-05T11:36:25.006Z
summary: >-
  Rewrite the filesystem package's task file parsing with zod: one schema
  per format version, built from shared field schemas (for fields whose
  form never changes across versions) and inline ones, pure migrations
  from version n to n + 1 (or an Error), and one top-level parseTaskFile.
  The same files parse to the same tasks, and the same files are rejected.
areas: [filesystem]
related: [wwpCeO5O8T1S8DA5dLKqp, de1uvGTQfn6godimdDGpo, a1YddpI18kVoJnIweIRyO]
blockedBy: []
---

## Definition

### Goal

Make reading task files simpler to follow and to extend. Today every
format version has a hand-written parser and its own validation helpers.
The user finds it convoluted ("a bit convoluted xd") and wants it
rebuilt on zod schemas, so a format version reads as one declaration and
adding a version is one schema and one migration.

### Context

- The filesystem package reads task files: it splits off the YAML
  frontmatter, reads the declared `version`, validates the file as that
  version, then migrates it step by step to the latest version (8 today).
  The dashboard shows the latest-version task, or, for a file that can't
  be parsed, an error card with the reason.
- Format versions so far: 1 (title), 2 (status), 3 (`updatedAt`), 4
  (`summary`, `areas`, `related`, `pr`), 5 (`type`), 6 (`createdAt`), 7
  (`tags`), 8 (`blockedBy`, a1YddpI18kVoJnIweIRyO). `AGENTS.md`, "Task
  file format versions", has each version's rules and migration values.
  The current design came from wwpCeO5O8T1S8DA5dLKqp.
- The task file format is the user's to change. This task changes how
  files are read, not the format.

### User's decisions

- **Install zod** and validate with it.
- **One zod schema per version**, built from common field schemas plus
  custom ones written inline in that version's schema.
- **When to make a shared field schema:** "when the field format never
  changes over the course of versions". A field whose form differs
  between versions gets its own schema in each version that differs.
- **Migrations are pure functions** that take one version and return the
  next version, or an `Error` (version 1 → version 2 | Error, and so on).
- **One top-level function, `parseTaskFile`,** that splits the file into
  frontmatter and body, parses the frontmatter with the YAML parser,
  runs it through the version schemas to find the one that applies,
  then migrates it, and returns the task in the current version.
- **Finding the schema:** "try parsing with all of them starting from
  version 1. Each schema will have the version field as `z.literal(x)`,
  so only one will match."
- **Clean code:** "don't make a mess, keep clear files, separate files
  when it makes sense".

### Behaviour

- **Nothing changes for files or the dashboard:** every file that parses
  today parses to the same task (the same fields and values, including
  trimming, dropped repeats, migration constants and defaults), and every
  file rejected today is still rejected. That holds for every version,
  1 to 8.
- **Which schema applies:** the frontmatter is tried against every
  version's schema in order from version 1, and the one whose
  `z.literal` version matches is used (the user's decision, above). When
  none matches, the error must still be useful: a file declaring a known
  version that breaks one of its rules (e.g. a version 8 file with a
  malformed `blockedBy` entry) fails with that version's rule, not with
  "no version matched" or with the other versions' errors (my default). A
  missing, malformed or unknown version is an error, as today.
- **Error messages** stay short and readable on the dashboard's error
  card, naming the field and the problem, like today ("Missing title",
  "Invalid status: …"). Their exact wording may change (my default); a
  raw dump of zod's issue list is not acceptable.
- The task types other packages use (the latest version's content) come
  from the schemas, so a field is declared once.

### Out of scope

- Any change to the format: no new version, no new fields or rules.
- Validation across files (unknown ids, cycles in `blockedBy`).

### Docs

- `AGENTS.md`, "Task file format versions": where the schemas and
  migrations live, and how a new version is added (its schema, reusing
  shared field schemas, and its migration). Update the `task-files`
  skill's pointer to gittasker's parser if the file moves.

### Done when

- Parsing is built on zod as decided above, with a schema per version,
  shared field schemas only for fields whose form never changed,
  migrations as pure version n → n + 1 | Error functions, and
  `parseTaskFile` as the one entry point.
- The filesystem package's tests cover every version's valid and invalid
  files and every migration, and pass.
- Every task file in this repo parses to the same result as before the
  change (checked by running the old and new parser over all of them;
  the report says how).
- `yarn lint` and `yarn test` pass.

## Report

### Summary

Started: reading the current parser and planning the zod layout.
