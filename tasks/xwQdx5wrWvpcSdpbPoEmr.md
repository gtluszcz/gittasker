---
title: Filter the board to finalised tasks, on by default
version: 8
type: feature
status: in_progress
updatedAt: 2026-11-15T10:23:00.899Z
createdAt: 2026-11-15T10:13:34.346Z
summary: >-
  The board shows every task from every worktree and remote branch, also
  ones that only exist on a task branch. Add a "Finalised" board filter
  (a task is finalised when a copy of it is on the project's final branch,
  main or master by default, local or on origin), on by default for new
  board panes, with worktrees reporting which branch they're on.
areas: [filesystem, server, web]
tags: [board]
related: [KxnNpvf7XFpsPbFvpSY7g]
blockedBy: []
---

## Definition

### Goal

The board shows each task once, whichever worktree or remote branch its
copies are on. Some of those tasks aren't "finalised" yet: they exist only
on a task branch (a draft someone is still writing, a teammate's branch),
not on the project's final branch. The user wants the board to show only
finalised tasks by default, with a filter they can change or remove.

### Context

- Today the dashboard reads tasks from every worktree and from every
  remote-tracking branch of `origin` (task KxnNpvf7XFpsPbFvpSY7g), and
  shows one copy per task, by the Latest snapshot rule. Nothing tells the
  page which branch a worktree is on, and for the remote it gets one copy
  per task (the one that won among the branches), so the page can't tell
  today whether a task has a copy on the final branch.
- The board has filters: one per field, shown as chips, built on the
  grouping fields. The docs note the room left for a field that's offered
  only as a filter and not for grouping.
- A board pane's filters are part of the saved dashboard setup. A new
  board pane starts with no filters.

### User's decisions

- "Finalised tasks are the ones that have at least one copy on master."
- "I need a filter that will show me only finalised tasks, should be on
  by default."
- Which branch counts: "worktree should report which branch its on.
  Finalised should be whatever is on a branch chosen as final, 'main' or
  'master' by default, doesn't have to be origin/main; local main is
  finalised as well even if not pushed."
- Board panes already saved in dashboard setups are left alone: they keep
  showing what they show now. Only new panes start with the filter on.
  No migration that turns it on in saved setups.
- It's a regular filter chip in the board's Filter button, not a separate
  toggle, and not a grouping field.

### Behaviour

- **The final branch** is one branch name per project: `main`, or
  `master` when the project has no `main` (my default for "main or master
  by default": `main` wins when both exist; "has" means a local branch or
  a branch on `origin` of that name).
- **A task is finalised** when at least one copy of it is on the final
  branch, whichever copy the board shows for it:
  - a copy in a worktree whose checked-out branch is the final branch
    (its files as they are on disk, like every worktree copy, so a task
    file just written there counts before it's committed; my default), or
  - a copy at the tip of `origin/<final branch>`, as of the last fetch.
  A copy that can't be parsed still counts as a copy (my default).
- **Worktrees report their branch:** the live state of each worktree
  includes the branch it's on (none for a detached HEAD), and follows a
  checkout of another branch in that worktree without a reload.
- **The filter:** a field "Finalised" with the values Yes and No, offered
  in the board's Filter button like the other fields, working like every
  other filter (chip "Finalised: Yes", editable, removable, one line at
  every width, in the collapsed Filter panel, Reset). It isn't offered in
  the Columns and Sections selectors. Yes shows finalised tasks, No the
  others, both checked everything.
- **On by default:** a new board pane (a new project's first pane, a
  pane switched to the Board view, Default after unreadable data) starts
  with "Finalised: Yes" set. A split still copies its pane's filters.
  Reset goes back to the start, i.e. to "Finalised: Yes" alone (my
  default; today Reset clears every filter), and is offered whenever the
  filters differ from the start.
- **The shown copy doesn't change:** a finalised task still shows its
  newest copy by the Latest snapshot rule, e.g. the in-progress copy on
  its task branch. The filter only decides which tasks are on the board.
- It's live: a task becomes finalised when its file appears on the final
  branch (a merge pulled into the main checkout, a fetch that brings it
  on `origin`'s final branch), without a reload.
- The filter applies to the board's tasks, its counts and its task
  dialog, like the other filters. The broken-files strip isn't filtered,
  as today. The Graph view isn't changed: it shows every task.
- A project with no `origin` works from its worktrees alone.
- Saved setups written before this change open exactly as they were.

### Out of scope

- Choosing the final branch in the UI or a setting (the user said "a
  branch chosen as final"; this task builds the default only, and keeps
  the branch name in one place so a setting can follow). Ask the user if
  it turns out to be needed for the task to make sense.
- Reading the local final branch from git when no worktree has it
  checked out: then only `origin`'s copy counts.
- Showing whether a task is finalised on its card or in the dialog.
- Any change to the task file format.

### Docs

- `AGENTS.md`: what finalised means and the final branch, the worktree's
  branch on the wire, the Finalised filter and the new start of a board
  pane, and the dashboard setup notes if the stored form changes.

### Done when

- With a task that exists only on a task branch (local worktree or
  `origin/tasks/...`), a new board pane doesn't show it, and shows it
  after removing the filter or picking No.
- A task on local `main` that isn't pushed is shown as finalised; so is
  one that's only on `origin/main`.
- Switching a worktree's branch, and a fetch, update the board live.
- A setup saved before the change opens with the panes and filters it
  had, and still saves.
- The new logic has tests; `yarn lint` and `yarn test` pass.

## Report

### Summary

In progress. Worktrees report their branch, the project has a final
branch, and the board has the new filter, on for new panes; being renamed
from "finalised" to "draft" (below), then docs and a check in the real app.

### Decisions

- **Naming: "draft", not "finalised"** (the user's decision, passed on by
  the orchestrator after work had started; it overrides the wording of the
  definition above). The user's words: "i think we should change naming:
  'finalised' to 'draft'". The rule is the same with the meaning inverted:
  a task is a draft when it has no copy on the final branch (none in a
  worktree checked out on it, none on `origin`'s branch of that name).
  The filter field is "Draft" with the values Yes (drafts only) and No
  (tasks on the final branch); a new board pane starts with "Draft: No",
  and Reset goes back to "Draft: No" alone. Where the definition says
  "finalised", read "not a draft".
- The filter's field id (`draft`) and the Yes/No wording are the
  orchestrator's choices, not the user's.
- **A draft's card is striped like construction tape** (the user's
  decision, passed on by the orchestrator after work had started; it
  overrides the definition's "Out of scope: showing whether a task is
  finalised on its card"). The user's words: "a task card that is draft
  should be displayed with a background being stripes like on a
  yellow/black buildign tape liek construction". The details are the
  orchestrator's: diagonal yellow and black stripes in both themes,
  wherever a draft's card is shown (the board and the Graph's nodes), the
  text staying easy to read, the card keeping its size and place, colours
  through theme tokens, "(draft)" in the card's name for screen readers,
  broken-file cards and placeholders not striped.
- **The stripes are two tones of the card's own colour, not yellow and
  black** (the user's decision, passed on by the orchestrator; it
  overrides the colours of the point above). The user's words: "the stripe
  should be between current card background color and and bit lighter tone
  in dark mode and bit darek tone in dark mode" (the orchestrator reads
  the second "dark mode" as light mode). The diagonal bands stay; they
  alternate between the card's background and a slightly darker tone of it
  in the light theme, a slightly lighter one in the dark theme.
