---
title: Parse task files with a zod schema per format version
version: 8
type: chore
status: finished
updatedAt: 2026-11-05T11:59:26.045Z
createdAt: 2026-11-05T11:36:25.006Z
summary: >-
  Task files are read by parseTaskFile on zod 4: one z.object schema per
  format version (version as z.literal) built from shared field schemas
  that carry the old short error messages, pure migrations
  (version n to n + 1 | Error) chained by a typed migrate, all in the
  filesystem package's taskFile folder; the hand-written parsers are
  gone. Old and new gave identical results and error messages on every
  task file in this repo's history and checkouts, about 130,000 variants,
  and every fishkey task.
areas: [filesystem]
related: [wwpCeO5O8T1S8DA5dLKqp, de1uvGTQfn6godimdDGpo, a1YddpI18kVoJnIweIRyO]
blockedBy: []
pr: 42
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

Task files are now read by `parseTaskFile`, built on zod 4: one
`z.object` schema per format version, made of shared field schemas, and
pure migrations from version n to n + 1. The old hand-written parser and
its generic version machinery are gone. Every file reads exactly as
before, checked by running both parsers over every task file in the
repo's history and on disk, about 130,000 variants of them, and every
task of the fishkey project (all of which parse, as before).

### What was done

- Added `zod` (^4.6.7, the current major) to the filesystem package's
  dependencies.
- New module folder `taskFile` in the filesystem package, four files:
  - `fields.ts`: the shared field schemas, one per field, named like the
    field (`title`, `status`, `updatedAt`, `areas`, `pr`, `tags`,
    `blockedBy`, …, plus `description` for the body), with `STATUSES`,
    `TYPES`, `TAG_PATTERN` and `TASK_ID_PATTERN`. Each schema carries
    its own error messages, written with one small helper (`message`):
    the same texts as before.
  - `versions.ts`: `contentV1` … `contentV8`, each a `z.object` with
    `version: z.literal(n)` and the version's fields in the order they're
    checked; `ContentV1` … `ContentV8` are their `z.output` types;
    `VERSIONS` lists them oldest first; `Content` is the latest (what the
    `Task` class and the server use) and `AnyContent` any version.
  - `migrations.ts`: `migrateV1` … `migrateV7`, each `(ContentVn) =>
    ContentVn+1 | Error`, a spread of the old task plus the new fields'
    fixed values; the constants `VERSION_3_INTRODUCED_AT` and
    `GITTASKER_FIRST_COMMIT_AT`; and `migrate`, a `switch` on the version
    that chains the steps (fully typed, no casts).
  - `parseTaskFile.ts`: the one entry point. It splits off the
    frontmatter (same regex as before), parses it with `yaml`, passes the
    frontmatter with the body as `description` to each schema in
    `VERSIONS` order, and migrates the first that succeeds.
- Removed the old `content.ts` (hand-written `parseV1` … `parseV8`, their
  helpers, and the generic `Parsers` / `Migrations` / `Format` /
  `parseWith` / `parseRaw` machinery) and its test file. The `Task`
  class now calls `parseTaskFile`.
- Tests: `parseTaskFile.vi.test.ts` has every old end-to-end case (valid
  and invalid files of every version, CRLF, BOM, broken frontmatter,
  versions) plus new ones: a null or text `version`, an unknown version
  reported before other problems, the declared version's error rather
  than another version's, the first broken field winning, later
  versions' fields ignored in an older file, a `description` key in the
  frontmatter ignored, trimming, and `VERSIONS` holding versions 1 to 8
  in order. `migrations.vi.test.ts` tests every migration (v2 → v3 is
  new) and `migrate` (from v1 and from v6 to v8, the latest returned as
  it is, an Error passed on, the input left unchanged).
- Docs: AGENTS.md has a new "Reading task files" point (the layout, how
  a version is chosen, the error messages, how to add a version) and
  points the format versions point at the new folder; the `task-files`
  skill's pointer to the parser and the code comments in `server` and
  `web` that named `content.ts` now name the new files (comments only).

### Key findings

- **How the version is chosen without bad errors:** every schema is
  tried from v1. Only the declared version's `z.literal` can pass, so a
  schema whose issues don't include `version` is the declared one: its
  first issue is the file's error. If every schema fails on `version`,
  the file's `version` is missing, not a whole number or unknown, and
  that's reported as before (`Missing version`, `Invalid version: …`,
  `Unknown version: 9`), ahead of any other problem.
- Zod reports an object's issues in the order of its shape, so listing
  fields in the old check order keeps "the first broken field" the same.
- Zod details that would have changed behaviour, avoided: `z.int()` and
  `.int()` reject integers above 2^53 (the old `pr` check accepted any
  whole number), so `pr` uses `Number.isInteger` in a `refine`; `.trim()`
  before a check would show the trimmed value in a list item's error, so
  list items check before trimming; `z.iso.datetime()` accepts other
  forms than `toISOString()`'s, so the times keep the old round-trip
  check.
- The error map receives the value (`input`) also for a missing key
  (`undefined`), so "missing" vs "invalid" is decided in the field
  schema itself.
- Output keys are now in each schema's order (with migrated fields after
  `description`); key order isn't part of the result anywhere (the web
  reads fields by name), and the comparison ignores it.

### How old and new were compared

Before deleting the old parser, both ran side by side in two temporary
Vitest files (not committed):

1. The old test file, with `parseContent` replaced by a wrapper that ran
   both parsers on each of its 113 fixtures and required the same task
   (`toStrictEqual`) or the same error message.
2. A corpus: all 170 task file blobs in the repo's git history (`git
   rev-list --all --objects -- tasks`, then `git cat-file --batch`) and
   the 143 task files on disk in the main checkout and every agent
   worktree, plus generated variants of each: every field (and
   `description`) left out or set to each of 48 values (blank, null,
   numbers including 0, -0, 1.5, 2^60, infinity and NaN, version numbers
   0 to 9, text, wrong-case statuses and types, lists with blanks,
   repeats, numbers, nulls, nested lists and objects, valid and invalid
   times, a date), every pair of fields broken at once, and the file
   re-declared as each version 1 to 8. In all 130,104 texts (every
   version parsing, and every kind of error) the results were identical:
   the same tasks (`isDeepStrictEqual`) and the same error messages.

3. **Another project's tasks** (the user's extra requirement: every task
   of fishkey's monorepo must parse). Read only, nothing copied into
   this repo: the `tasks/` folders of both of its worktrees (62 files
   each, versions 5 and 7, 63 distinct texts) all parse with the old
   and the new parser, to identical tasks. Its 161 task blobs in git
   history plus the same kinds of variants (93,025 texts) also gave
   identical results; 39 of those blobs are fishkey's older
   plain-Markdown task notes from before it used gittasker (no
   frontmatter), rejected by both with `Missing frontmatter`. Its files
   showed one shape the tests didn't have, a `summary: >-` folded block
   with one-line lists, now tested with a made-up file.

The final run of all three (after the last change to the parser's
code, a tidy-up of `parseTaskFile`'s loop) found no difference: 130,868
gittasker texts and 93,025 fishkey texts, plus the 113 fixtures. `yarn lint` and `yarn test --force` pass; the standalone server on a
spare port read all 143 tasks of this repo's three worktrees with no
broken file.

### Decisions

- **Error messages kept word for word** (allowed to change, but keeping
  them made the comparison exact): each field schema has its message
  set with zod's `error` option, and the first issue's message is the
  file's error, so no zod wording reaches the dashboard.
- **The body is part of the schema** as `description` (a shared
  `z.string().trim()`), so each version's type comes whole from its
  schema. The frontmatter is spread first, so a `description` key in the
  frontmatter is overwritten, as it was ignored before.
- **Every field is a shared schema** today, because no field has changed
  form since its version added it; the only inline part is each
  version's `version: z.literal(n)`. `blockedBy`, in one version so far,
  is shared too: its form hasn't changed. The rule for a future change
  (the new form inline in that version's schema) is in the comments and
  AGENTS.md.
- **Full field lists, not `extend`**: each version's schema lists all its
  fields, so one declaration shows the whole version.
- **Layout**: a `taskFile` folder with four files (fields, versions,
  migrations, entry point) instead of one file per version: the eight
  schemas are 10–15 lines each and read best side by side.
- **Kept the names** `Content`, `ContentVn` and `migrateVn` (`Task` is
  the watcher class), so `server` needed no change beyond comments.
- **`migrate` takes an Error too**, so each step reads
  `return migrate(migrateV1(content))`. The old runtime checks for a
  migration that throws or skips a version are gone: migrations return
  Errors, and the types check every step.
- Dropped the unused `Status` and `Type` type exports, and the old
  tests of the generic machinery (made-up versions), which no longer
  exists.

### Follow-ups

- None needed. If a version ever changes a field's form, that's the
  first inline field schema; AGENTS.md says where it goes.
