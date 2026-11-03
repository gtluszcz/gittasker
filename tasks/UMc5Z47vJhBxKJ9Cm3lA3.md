---
title: Add tags to task files in format version 7
version: 7
type: feature
status: finished
updatedAt: 2026-11-03T09:47:52.680Z
createdAt: 2026-11-03T09:15:20.087Z
summary: >-
  Format version 7 adds an optional tags list (lowercase letters, digits,
  single hyphens; a malformed tag makes the file unreadable, a repeated
  one is dropped; older versions have none). The board has a Tag field
  (alphabetical, then No tag) for columns, sections and filters, cards can
  show a Tags subtitle item (off by default) and the dialog a Tags row.
  managing-tasks has the command listing every tag in use with counts;
  tags are added with caution, only for recurring themes (product areas,
  feature domains), and new tags need the user's approval.
areas: [filesystem, server, web, repo]
related: [qiefWEAOkVmyHw32jtUpy, U960ZmVbpr4Od7RTmpbqh, W0sOFkLWlZpslcEl8bIyU]
pr: 38
---

## Definition

### Goal

Group tasks by the part of the product they're about, such as
"statistics", so all the work on one part shows together on the board,
including work added long after the first tasks were finished.

### Context

- The user wants to group tasks into features. A parent task (epic) was
  considered and dropped: once its work is finished, a later task on the
  same part of the product (a new statistics chart half a year on) has
  nowhere good to go. A tag is never "done", so later work just gets the
  same tag.
- `areas` already lists the packages a task changed; tags are different:
  what the task is about, for the user, not where the code is.
- The task file format is versioned (`AGENTS.md`, "Task file format
  versions"); version 6 added `createdAt` (qiefWEAOkVmyHw32jtUpy), and this
  follows the same pattern. Only the user decides on a new version; the
  user has decided this one.
- The board's grouping fields are each one entry in a list, and every
  grouping field gets filters for free (U960ZmVbpr4Od7RTmpbqh); a field
  can put a task in several groups. Card subtitle items are also one entry
  each (W0sOFkLWlZpslcEl8bIyU).

### User's decisions

- "I want tags in my tasks", to group by them.
- No list of tags to start with: the first ones come with new tasks, and
  the user approves each new tag.
- Existing task files aren't tagged in bulk: a file gets tags when it's
  created or next edited (as with versions 5 and 6).
- "The managing-tasks skill should list a command that gets all tags
  possible and in use right now."

### Behaviour

- **Format version 7** adds `tags`, an optional list, e.g.
  `tags: [statistics, board]`, written like `areas`. A missing `tags` is an
  empty list. Each tag is lowercase letters, digits and hyphens
  (`card-subtitle`), so the same tag can't be spelled two ways; a file
  with any other tag can't be parsed, like a bad `updatedAt` (my default).
  Whether a repeated tag is rejected or dropped is the worker's call.
- **Migration:** files of versions 1 to 6 are read with no tags.
- **Upgrading files:** an agent that edits a version 2 to 6 file upgrades
  it to version 7 in the same edit (with what the earlier upgrades already
  add), giving it tags if any fit. Version 1 files stay version 1. Nothing
  is upgraded in bulk.
- **The wire types** carry `tags` for every task.
- **Which tags exist:** the tags in use across the task files are the
  vocabulary; there's no separate list in `AGENTS.md` to keep in sync (my
  reading of "start empty" plus the user's command: one source that can't
  go stale). The `managing-tasks` skill gives a command printing every tag
  in use with how many tasks have it, run before choosing tags.
- **Choosing tags (`managing-tasks`):** a tag names a lasting part of the
  product the task is about (statistics, filters), not the kind of work
  (that's `type`) or the package (that's `areas`). A task gets the tags
  that fit from those in use; a new tag is proposed to the user and used
  only once they approve it. A task may have no tags.
- **Board:** a "Tag" grouping field, one entry in the fields list: one
  group per tag in use, alphabetical, a task with several tags in each of
  them, tasks without tags in a "No tag" group. Columns, sections and
  filters by tag come from that entry, as for other fields.
- **Card subtitle:** a "Tags" item, each tag a chip like the areas, off by
  default (my default).
- **Task dialog:** a "Tags" row, shown like the areas, left out when empty
  (my default).

### Out of scope

- Parent tasks (epics).
- Tagging the existing task files.
- Renaming or merging tags across files.

### Docs

- `task-files` skill: version 7, the `tags` field and its form, the new
  upgrade rule, and a query for the tasks with a given tag.
- `managing-tasks` skill: the command listing every tag in use (with
  counts), and the rules for choosing tags and proposing new ones. The
  skills stay project-neutral. Validate with `claude plugin validate .`.
- `AGENTS.md`: version 7 in the format versions history and upgrade
  policy, that this repo has no fixed tag list (new tags need the user's
  approval), and the Tag field, subtitle item and dialog row.

### Done when

- Version 7 files with valid tags parse, ones with a malformed tag don't,
  and versions 1 to 6 migrate with no tags; covered by the filesystem
  package's tests.
- The board groups and filters by tag, with a task in every tag's group,
  and the subtitle and the task dialog show tags; the report has
  screenshots.
- The command in `managing-tasks` prints every tag in use with its count
  (shown in the report on a few temporarily tagged files, not committed).
- The skills and `AGENTS.md` describe version 7, and the plugin validates.
- This task's own file is upgraded to version 7 when the worker edits it
  (the first version 7 file), with no tags unless the user approves some.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

Task files have format version 7 with an optional `tags` list. The board
groups and filters by tag (a "Tag" field), cards can show tags in their
subtitle, and the task dialog has a Tags row. The skills describe version
7 and how to choose tags, and `managing-tasks` has a command printing
every tag in use with its count; after the user's review, they say tags
are added with caution, only for recurring themes. This file is the
first version 7 file, with no tags. Finished, in PR #38.

### What was done

- Format version 7 in the filesystem package: an optional `tags` list,
  each tag lowercase letters and digits with words joined by single
  hyphens (`card-subtitle`); any other tag (capitals, underscores,
  spaces, a leading, trailing or double hyphen, a number, an empty text)
  or a `tags` that isn't a list makes the file unreadable
  (`Invalid tags: …`). A missing or empty `tags` is no tags. Versions 1 to
  6 migrate with no tags; `tags` in a version 6 file is ignored. Tests
  cover all of it, plus the version 6 fields still being checked in a
  version 7 file.
- The wire type for a task's content carries `tags` for every task.
- Board: a "Tag" grouping field (one new field entry), offered last in
  Columns and Sections. One group per tag in use, alphabetical, then
  "No tag" for tasks without tags; a task with several tags is in each of
  their columns or sections. No mark before the label. Filters by tag came
  with the field, with no other change: the Filter popover lists the tags
  in use and "No tag". Tests cover tag columns and sections in both
  layouts, the No tag group, labels, and the real Tag field in the "every
  field" and "every pair of fields" checks (their test tasks now have
  tags).
- Card subtitle: a "Tags" item, between PR and Areas, a chip per tag like
  the areas (the whole list on hover). Off by default. The areas and tags
  share one small chip-list component.
- Task dialog: a "Tags" row after Updated and before Areas, chips like the
  areas, left out when the task has no tags.
- `task-files` skill: version 7 in the example and the field list, the
  `tags` field and its form, the rule to write `areas`, `tags` and
  `related` on one line, a query for the tasks with a tag, and the new
  upgrade rule (an edited v2 to v6 file becomes v7, with the tags that
  fit, plus what the earlier upgrades add; never edit files just to tag
  them). `managing-tasks`: a "Choosing tags" section (what a tag is, the
  tags in use as the vocabulary, the command, new tags only with the
  user's approval, only created or edited tasks get tags).
  `working-on-tasks`: the v7 upgrade, and checking `tags` (asking the
  manager for a new tag). `orchestrating-tasks`: `tags` in the frontmatter
  check. `claude plugin validate .` passes (only the expected `version`
  warning).
- `AGENTS.md`: v7 in the format versions history and upgrade policy, that
  this repo has no fixed tag list (new tags need the user's approval), the
  Tag field, the Tags subtitle item and the dialog row.
- The command, run on a scratch copy of this repo's tasks with four
  files temporarily tagged and a body quoting a `tags` line (nothing
  committed), printed:

  ```text
     3 board
     1 card-subtitle
     1 filters
     2 task-format
  ```

  The quoted line in the body wasn't counted; on the real tasks it prints
  nothing (no tags in use yet).
- Screenshots (handed to the orchestrator, not committed) from a
  standalone server on a throwaway git repo holding those tagged copies:
  tag columns with status sections and the Tags subtitle on; the Columns
  menu; the Tag filter's values; the board filtered to `board`, as status
  columns; this task's dialog with its Tags row; and a file with a
  malformed tag as an error card ("Invalid tags: "Card_Subtitle" …").
- Checks: `yarn lint` and `yarn test --force` pass.

### Review round 1

- **User's decision** (PR #38): "tags should be added with caution and
  mainly for recurring themes among tasks, product area, feature domain
  etc."
- `managing-tasks`, "Choosing tags": a tag is a recurring theme among the
  tasks (a product area, a feature domain) that several tasks share or
  will share, never a one-off topic; a new "Add tags with caution" rule
  (tag only when a task clearly belongs to such a theme; when in doubt, no
  tag; many tasks have none); a new tag is the exception, proposed only
  for a theme that clearly recurs (several tasks already share it, or more
  work is plainly coming), naming the tasks it would gather. The approval
  rule and preferring tags in use stay.
- `task-files`: the `tags` field says the same briefly (recurring themes,
  used sparingly, many tasks have none), the upgrade rule gives a task
  tags only if any clearly fit, and the "Scanning tasks" paragraph is
  rewrapped to 80 columns.
- `AGENTS.md`: this repo's conventions record the user's decision.
- `claude plugin validate .` and `yarn lint` pass.

### Decisions

- A repeated tag is dropped (keeping the first), not rejected: it's
  harmless, and an unreadable copy of a task wins over every other copy
  on the dashboard, so rejecting would hide the task behind an error card
  for a typo that changes nothing.
- Hyphens only between letters or digits (no `-board`, `board-` or
  `card--subtitle`), so a tag still can't be spelled two ways.
- Tags aren't trimmed: a quoted tag with spaces is malformed, not fixed.
  Tags written as a block list (`- statistics`) or quoted parse too (it's
  YAML), but the skills ask for the one-line form, which the queries rely
  on.
- "No tag" is the group of tasks without tags, last in the Tag field's
  order (after the alphabetical tags), like a leftover bucket. Its group
  value contains a space, so it can never be a real tag.
- The Tag field has no mark: a tag has no colour or icon of its own, and
  one shared icon in every header would add nothing.
- Tags come before Areas in the subtitle and the dialog: they say what
  the task is about, which matters more to the reader than where the code
  is.
- The tags command prints tags alphabetically (as the board orders them),
  with counts, from the frontmatter only, and works with plain shell
  tools, so it fits any project using the plugin.

### Follow-ups

- Tag chips and area chips look the same on a card when both items are
  on (the hover text tells them apart); a different look for tags could
  help.
- `AGENTS.md`'s "Scan task frontmatter first" still says the dashboard
  doesn't show the v4 fields, but the dialog shows them now.
