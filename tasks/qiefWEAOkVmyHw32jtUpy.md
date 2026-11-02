---
title: Add createdAt to task files in format version 6
version: 6
type: feature
status: finished
updatedAt: 2026-11-02T21:03:55.402Z
createdAt: 2025-11-20T09:19:47.000Z
summary: >-
  Task file format version 6 adds a required createdAt (exact toISOString
  form, set once at creation, not compared with updatedAt); versions 1 to 5
  migrate with GITTASKER_FIRST_COMMIT_AT, 2025-11-20T09:19:47.000Z. The wire
  type carries it, the task dialog shows a Created row before Updated, and
  the task-files skill and AGENTS.md describe v6 and the new rule: an edited
  v2 to v5 file is upgraded to v6 with createdAt set to the constant.
areas: [filesystem, server, web, repo]
related: [MP6ff9NtCIxfxBLKD4kDu, n3oQU25X0jawyZ5plu73w, W0sOFkLWlZpslcEl8bIyU]
pr: 34
---

## Definition

### Goal

Know when each task was created, so the dashboard can show it (in the task
dialog now, and on cards and for sorting or grouping later). The user asked
for it after leaving a created date out of the card subtitle picker
(W0sOFkLWlZpslcEl8bIyU) because the format didn't have one.

### Context

- The task file format is versioned; the current version is 5, which added
  `type` (MP6ff9NtCIxfxBLKD4kDu). Version 3 added `updatedAt`
  (n3oQU25X0jawyZ5plu73w), and older files migrate with a fixed constant
  for it, `VERSION_3_INTRODUCED_AT`; this task follows the same pattern.
- The project's rules: only the user decides on a new format version; the
  user has decided this one (below). The `gittasker` plugin's `task-files`
  skill documents the format for agents in any project, and `AGENTS.md`
  documents this repo's version history and upgrade policy.
- `updatedAt` must be exactly `new Date().toISOString()`'s format, or the
  file can't be parsed; `createdAt` follows the same rule.

### User's decisions

- "We need to add createdAt to our tasks." This is format version 6.
- "When migrating, assume old tasks have been created the moment this repo
  had its first commit; put it as a const in code." gittasker's first
  commit ("Init repository", d70af685b5c6320c1c2de5f33efed75a8a5b603e) was
  made at 2025-11-20T10:19:47+01:00, so the constant is
  `2025-11-20T09:19:47.000Z`, a fixed value in the code (not read from git
  at runtime), next to `VERSION_3_INTRODUCED_AT`.

### Behaviour

- **Format version 6** adds `createdAt`, required, when the task file was
  created, in exactly the `toISOString()` format, like `updatedAt`. It's
  set once, when the file is created (the same value as that first
  `updatedAt`), and never changed afterwards. A version 6 file without
  `createdAt`, or with any other form, can't be parsed and shows on the
  dashboard as an unreadable file, like a bad `updatedAt`. Whether
  `createdAt` is before `updatedAt` isn't checked (my default).
- **Migration:** files of versions 1 to 5 are read with `createdAt` set to
  the constant. Nothing else about reading them changes.
- **The wire types** carry `createdAt` for every task, so the web has it
  for every version.
- **Task dialog:** its details column shows "Created" with the created
  time, formatted like "Updated", next to it (my default). Tasks migrated
  from older versions show the constant's time.
- **Upgrading files:** the rule in the `task-files` skill becomes: an
  agent that edits a version 2, 3, 4 or 5 file upgrades it to version 6
  in the same edit, adding `createdAt` with the migration constant's value
  (plus `type` and the version 4 fields for older files, as today);
  version 1 files stay version 1. This repo's task files are not upgraded
  in bulk; they're upgraded when edited (my default, as for version 5).
- **New tasks** are written as version 6 with `createdAt` (the skill's
  instructions and its example frontmatter show it).
- The Latest snapshot rule (which copy of a task the dashboard shows) is
  unchanged: it still uses `updatedAt`.

### Out of scope

- A "Created" item in the card subtitle picker (W0sOFkLWlZpslcEl8bIyU),
  sorting or grouping by created date: follow-ups once both tasks are in.
- Reading real creation times from git history.

### Docs

- The `task-files` skill: the version 6 format, `createdAt`, how to set
  it, and the new upgrade rule. Validate the plugin with `claude plugin
  validate .` after editing.
- `AGENTS.md`: version 6 in the format versions history, with the
  constant and the upgrade policy for this repo.

### Done when

- Version 6 files with a valid `createdAt` parse; ones with it missing or
  malformed don't; versions 1 to 5 migrate with the constant. Covered by
  the filesystem package's tests.
- The task dialog shows the created time, for new and migrated tasks.
- The skill and `AGENTS.md` describe version 6, and the plugin validates.
- This task's own file is upgraded to version 6 when the worker edits it
  (the first file to use the new format).
- `yarn lint` and `yarn test` pass.

## Report

### Summary

Finished (PR #34). Task files have format version 6 with a required
`createdAt`; older files migrate with the time of gittasker's first
commit. The task dialog shows it, and the `task-files` skill and
`AGENTS.md` describe the format and the new upgrade rule. This file is the
first one written as version 6.

### What was done

- Format version 6 in the filesystem package: a required `createdAt` in
  exactly the `toISOString()` form (missing or any other form makes the
  file unreadable, with the same messages as `updatedAt`), and a migration
  from version 5 that sets it to `GITTASKER_FIRST_COMMIT_AT`
  (`2025-11-20T09:19:47.000Z`). Tests cover a valid v6 file, missing and
  malformed `createdAt`, a `createdAt` later than `updatedAt` (accepted),
  a `createdAt` in a v5 file (ignored) and every older version migrating
  with the constant.
- The wire type for a task's content carries `createdAt` for every task;
  the server passes the parsed content through as before.
- Task dialog: a "Created" row right before "Updated", formatted the same
  way (locale date and time, the exact ISO time on hover).
- `task-files` skill: version 6 in the example and field list, `createdAt`
  set once at creation to the same value as the first `updatedAt`, and the
  upgrade rule (an edited v2 to v5 file becomes v6 with `createdAt`
  `2025-11-20T09:19:47.000Z`, never the current time). `working-on-tasks`
  names the new upgrade. `claude plugin validate .` passes (only the
  expected `version` warning).
- `AGENTS.md`: v6 in the format versions history, with the constant and
  this repo's upgrade policy, and the dialog's new row.
- This task file upgraded to version 6, with the constant as `createdAt`.
- Checks: `yarn lint --force` and `yarn test --force` pass. Not checked in
  a browser or against a running server (the worktree sandbox refuses to
  start the server, which runs git); the dialog change is one row and is
  type-checked.

### Key findings

- `createdAt` in a version 5 file is ignored, as any unknown field is: the
  v5 parser doesn't read it, and the migration sets the constant.

### Decisions

- The constant is named `GITTASKER_FIRST_COMMIT_AT`, after the moment it
  stands for, like `VERSION_3_INTRODUCED_AT`.
- `updatedAt` and `createdAt` share one time parser, so their error
  messages match (`Missing createdAt`, `Invalid createdAt: … (expected e.g.
  …)`).
- "Created" comes before "Updated" in the dialog (chronological order).
- The skill gives the constant's literal value, since other projects
  using the plugin get the same migration value from gittasker's parser.

### Follow-ups

- A "Created" item in the card subtitle picker (after
  W0sOFkLWlZpslcEl8bIyU is in).
- Sorting or grouping the board by created date.
