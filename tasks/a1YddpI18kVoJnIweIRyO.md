---
title: Add blockedBy to task files in format version 8
version: 8
type: feature
status: finished
updatedAt: 2026-11-05T11:23:37.059Z
createdAt: 2026-11-05T11:08:16.143Z
summary: >-
  Format version 8 adds a required one-line blockedBy list of task ids
  (blockedBy: [] for none; entries letters, digits, _ and -; repeats
  dropped), the tasks that must be finished before this one can start;
  versions 1 to 7 migrate with none. The task dialog shows a Blocked by
  row after Status with each blocker's title, status and id (a hidden one
  as plain text, still with its status). The skills chain ordered tasks
  with it, keep related for loosely coupled ones, and hold back workers
  on blocked tasks. This file is the first v8 file.
areas: [filesystem, server, web, repo]
related: [UMc5Z47vJhBxKJ9Cm3lA3]
blockedBy: []
pr: 40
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

Format version 8 is in: `blockedBy` is a required list of task ids
(`[]` for none), older files read with an empty list, and the task
dialog shows a "Blocked by" row with each blocker's status. The four
skills and `AGENTS.md` describe version 8, what `related` and
`blockedBy` each mean, and how blockers are used. This file is the
first version 8 file.

### What was done

- **Parser:** version 8 is version 7 plus `blockedBy`. A v8 file without
  it (or with `blockedBy:` and nothing after it) fails with "Missing
  blockedBy (write blockedBy: [] for no blockers)". A `blockedBy` that
  isn't a list fails, and so does an entry that isn't a task id
  ("Invalid blockedBy: "a.md" (expected a task id, e.g.
  jBf6xnMJ9tkm9W09dcyTI)"). A repeated id is dropped, keeping the first.
  Versions 1 to 7 migrate with `blockedBy: []`; `blockedBy` in a v7 file
  is ignored. An id may be in both `related` and `blockedBy`. Whether
  ids exist or form a cycle isn't checked.
- **Wire types:** every task's content carries `blockedBy`.
- **Task dialog:** a "Blocked by" row right after Status (left out when
  empty), in `blockedBy` order. Each blocker shows its title, its status
  dot and name, and its id. A blocker the filters show is a button that
  shows it in the same dialog. One the filters hide is plain text but
  keeps its title and status. An id with no task shows "No task with
  this id", and an unreadable file shows "The task's file can't be
  read".
- **Skills:**
  - `task-files`: version 8 and the field's form, with `related`
    reworded to "loosely coupled tasks worth reading". It says what
    each field means and that a blocker doesn't have to be in `related`
    (both is allowed), and covers the upgrade rule (v2 to v7 become v8
    when edited). New queries: a task's blockers with their statuses,
    and the tasks a task blocks.
  - `managing-tasks`: tasks that must go in order are chained with
    `blockedBy`, using only existing ids and no cycles; loosely coupled
    ones go in `related`.
  - `orchestrating-tasks`: no worker on a task whose blockers aren't all
    finished. A cancelled blocker, or an id with no file, is asked of
    the user. Once a task is merged, the tasks it unblocked are the
    candidates for the next workers, with a query that lists the `to_do`
    tasks whose blockers are all finished.
  - `working-on-tasks`: a new "Before you start" section, so an agent
    given a blocked task tells its manager before starting.
- **`AGENTS.md`:** the version 8 history entry, with the user's words on
  `related` vs `blockedBy`, the new upgrade policy (v2 to v7 become v8
  when edited) and the dialog's "Blocked by" row.

### How it was checked

- Filesystem tests cover:
  - a full v8 file;
  - `blockedBy: []`;
  - missing and empty `blockedBy`;
  - block-list and quoted forms;
  - repeated ids;
  - an id in both `related` and `blockedBy`;
  - malformed entries (`abc.md`, `tasks/abc`, `two words`, `'#16'`,
    `16`, `true`, nested lists and maps);
  - the v7 checks in a v8 file;
  - `blockedBy` ignored in a v7 file;
  - `migrateV7`.

  The web tests cover `describeBlockers`. Every task file in this repo
  still parses, and this one parses as version 8 with no blockers.
- Screenshots (handed to the orchestrator, not committed, like earlier
  tasks):
  - Setup: a throwaway git repo in the scratchpad held a chain of v8
    task files (finished, then in progress, then to do). The to-do task
    was also blocked by an unreadable file and an unknown id. A
    standalone server ran on port 3187 with a temporary data folder and
    the browser build; headless Chrome took the shots through
    playwright-core, installed in a scratch folder, not a project
    dependency.
  - Shots: the to-do task's dialog in light and dark, after following a
    blocker, and with a Status filter hiding finished tasks (the
    finished blocker becomes plain text with its status).
  - The server was stopped afterwards.
- The shell queries in the skills were run on the same throwaway repo.
- `yarn lint`, `yarn test --force` and `claude plugin validate .` pass.
  The plugin check gives only the expected `version` warning.

### Decisions

- **What counts as a task id:** letters, digits, `_` and `-`
  (`TASK_ID_PATTERN`).
  - This fits nanoids (both the skills' alphanumeric ones and nanoid's
    default alphabet) and older names like `task_001`, and catches the
    likely mistakes: a file name, a path or a title.
  - Ids with other characters (a file named `a.b.md`) can't be blockers.
  - An id YAML reads as a number (a file named `16.md`) must be quoted.
  - The rule can be loosened later without breaking files.
- **A blocker the filters hide still shows its title and status, as
  plain text.** The definition asks for plain text there, and also that
  the row shows whether each blocker is finished. Showing only the id,
  as Related does, would hide exactly that whenever a filter hides
  finished tasks. So the statuses are looked up on the whole board,
  while the button that shows the task follows the filters.
- **The row comes right after Status**, not next to Related, so it's in
  view when the dialog opens; together the two rows say whether the task
  can start.
- **Messages:** unknown ids and unreadable files each get a short text,
  so it's clear why no status is shown.
- **No "can start" summary line** in the row; the statuses beside each
  blocker are enough.

### Follow-ups

- Showing on cards or the board that a task is blocked (an indicator, a
  subtitle item, or a field to group or filter by), as the definition's
  Out of scope says.
- A cross-file check for unknown ids and cycles in `blockedBy` (for
  example a script or a test over `tasks/`).
