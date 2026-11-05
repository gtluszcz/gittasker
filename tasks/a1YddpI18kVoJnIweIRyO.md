---
title: Add blockedBy to task files in format version 8
version: 8
type: feature
status: in_progress
updatedAt: 2026-11-05T11:14:54.604Z
createdAt: 2026-11-05T11:08:16.143Z
summary: >-
  Format version 8 adds a required blockedBy list of task ids (empty for
  older versions), the tasks
  that must be finished before this one can start, so the user can write
  chains of tasks that depend on each other. The task dialog shows it,
  and the skills use it when splitting work and when handing tasks to
  workers.
areas: [filesystem, server, web, repo]
related: [UMc5Z47vJhBxKJ9Cm3lA3]
blockedBy: []
---

## Definition

### Goal

Let the user write chains of tasks, each depending on the one before, so
it's recorded in the frontmatter (not only in prose) which tasks must be
finished before a task can start, and agents can follow that order.

### Context

- Today a dependency can only be written as a `related` id plus a
  sentence in the definition saying which goes first; `related` doesn't
  say which direction, nor that it's a dependency, so an orchestrator
  can't read the order from the frontmatter.
- The task file format is versioned (`AGENTS.md`, "Task file format
  versions"); version 7 added `tags` (UMc5Z47vJhBxKJ9Cm3lA3), and this
  follows the same pattern. Only the user decides on a new version; the
  user has decided this one.

### User's decisions

- "`blockedBy: taskId[]` as a new parameter in the frontmatter", so the
  user can "input chains of tasks that each depend on each other".
- It "needs to be a new version": format version 8.
- "Not optional, required in v8"; files from earlier versions are
  assumed to have had it empty.
- What each field means, in the user's words: `related` is "a pointer
  for humans and AI to understand that those tasks are loosely coupled
  and it can be useful to read the other one while implementing";
  `blockedBy` means "there is no point, or it's straight up impossible,
  to implement this task while the other is not finished yet".
- An id may be in both `related` and `blockedBy` (not a mistake), but
  the guidance is that an id in `blockedBy` doesn't have to appear in
  `related` too.

### Behaviour

- **Format version 8** adds `blockedBy`, a required list of task ids,
  written on one line like `related`, e.g.
  `blockedBy: [jBf6xnMJ9tkm9W09dcyTI]`, or `blockedBy: []` for a task
  with no blockers. A version 8 file without `blockedBy` can't be parsed,
  like one without `updatedAt`. It names the tasks that must be `finished` before this task can
  be worked on. A chain is each task blocked by the one before it.
- **Form:** each entry must look like a task id; a file with a malformed
  entry, or a `blockedBy` that isn't a list, can't be parsed, like a
  malformed tag (my default). A repeated id is dropped, keeping the first
  (my default, as for tags). Whether an id exists, or whether ids form a
  cycle, is not something one file can know, so the parser doesn't check
  it.
- **Migration:** files of versions 1 to 7 are read with an empty
  `blockedBy`.
- **Upgrading files:** an agent that edits a version 2 to 7 file
  upgrades it to version 8 in the same edit (with what the earlier
  upgrades already add), with `blockedBy` listing the task's blockers,
  or `[]` if it has none. New tasks always have it. Version 1 files stay version 1. Nothing is upgraded in bulk.
- **`related` and `blockedBy` are separate:** `related` is for loosely
  coupled tasks worth reading while working on this one; `blockedBy` for
  tasks that must be finished first. A blocker doesn't have to be listed
  in `related` too, though listing it in both is allowed (the user's
  decisions, above). The skills say this wherever they describe the two
  fields.
- **The wire types** carry `blockedBy` for every task.
- **Task dialog** (my default): a "Blocked by" row listing the blocking
  tasks like the related row does (a click shows that task, an id not on
  the board or hidden by the filters is plain text), and each blocker
  shows whether it's finished, so it's visible whether the task can
  start. Left out when empty.
- **Skills** (my default):
  - `task-files`: version 8, the field and its form, the upgrade rule,
    and queries for a task's blockers and for the tasks a task blocks.
    Its description of `related` (which today includes the task this
    one "depends on") is brought in line with the meanings above.
  - `managing-tasks`: when a request is split into tasks that must go in
    order, chain them with `blockedBy` (instead of only describing the
    order in prose); only existing ids, no cycles.
  - `orchestrating-tasks`: a task whose blockers aren't all `finished`
    isn't handed to a worker; when one finishes, the tasks it unblocks
    are the candidates for the next workers. What to do when a blocker
    is `cancelled` is asked of the user, not guessed.
  - `working-on-tasks`: an agent given a blocked task says so before
    starting.

### Out of scope

- Showing on cards or the board that a task is blocked (an indicator, a
  subtitle item, a field to group or filter by); a follow-up if wanted.
- Checking across files for unknown ids or cycles.
- Adding `blockedBy` to existing task files.

### Docs

- The skills, as above; they stay project-neutral. Validate with
  `claude plugin validate .`.
- `AGENTS.md`: version 8 in the format versions history and upgrade
  policy, and the dialog's "Blocked by" row.

### Done when

- Version 8 files with a valid `blockedBy` (including `[]`) parse, ones
  without it or with a malformed entry don't, repeated ids are dropped, and versions 1 to 7 migrate with
  an empty list; covered by the filesystem package's tests.
- The task dialog shows a "Blocked by" row with each blocker and whether
  it's finished; the report has a screenshot (from a temporary chain of
  task files, not committed).
- The skills and `AGENTS.md` describe version 8 and how blockers are
  used, and the plugin validates.
- This task's own file is upgraded to version 8 when the worker edits it
  (the first version 8 file).
- `yarn lint` and `yarn test` pass.

## Report

### Summary

Started: reading the parser, the wire types, the task dialog and the
skills.
