---
title: Hide draft tasks on the board by default
version: 8
type: feature
status: finished
updatedAt: 2026-11-15T10:44:36.379Z
createdAt: 2026-11-15T10:13:34.346Z
summary: >-
  A task with no copy on the project's final branch (main, else master;
  a worktree checked out on it, or origin's branch) is a draft. Worktrees
  report their branch live, the board has a filter-only "Draft" field
  (Yes/No), new board panes start with "Draft: No" and Reset returns to
  it, and a draft's card is striped between the card colour and a
  slightly darker tone of it in both themes.
  Saved setups are untouched (no new setup version).
areas: [filesystem, server, web]
tags: [board]
related: [KxnNpvf7XFpsPbFvpSY7g]
blockedBy: []
pr: 65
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

Done. A task with no copy on the project's final branch is a draft; new
board panes hide drafts with a "Draft: No" filter chip, and a draft's
card is striped wherever it's shown. The naming and the stripes came from
the user after work started (Decisions, below), so where the definition
says "finalised", read "not a draft".

### What was done

- **Worktrees report their branch.** Each worktree's live state has the
  branch checked out in it (none on a detached HEAD), re-read whenever
  its `HEAD` changes, so a checkout shows without a reload; the page gets
  it in the snapshot and as a `worktree.changed` message.
- **The final branch** is `main`, or `master` for a project with no
  `main` (a local branch or one on `origin`), `main` with neither; one
  module has the names. It's part of the project's data in the snapshot.
- **The remote's part:** each task's copy from the remote says whether
  the task has a copy on `origin`'s final branch (any copy, parsed or
  not), since the page only gets one copy per task.
- **Draft, decided in one place:** a selector over the worktrees, the
  remote's tasks and the final branch gives each shown task `draft`; the
  filter and the cards both read it. The copy shown never changes.
- **The Draft filter:** a filter-only field (Yes: drafts, No: tasks on
  the final branch), listed in the Filter button after the grouping
  fields and not in Columns or Sections. New board panes start with
  "Draft: No"; Reset goes back to that and is offered whenever the
  filters differ from it (also with no filters); the toolbar's one-line
  fitting counts Reset only while it's shown.
- **Empty states:** a project with no tasks says "No tasks yet" whatever
  the filters; "No tasks match the filters" has its Reset only when the
  filters aren't the start's.
- **Draft cards:** diagonal 8px stripes at 45 degrees between the card's
  background and a slightly darker tone of it in both themes (a theme
  token of its own), on the board and the Graph's nodes; "(draft)" in the card's name
  for screen readers; a "Draft" row in the task dialog.
- **Saved setups:** no new setup version and no migration. A stored
  `draft` filter is restored like any other; a setup with no filters
  opens with none.
- `AGENTS.md` covers all of it.

### How it was checked

- Vitest: the final branch (pure, and real temporary repos), a
  worktree's branch following checkouts (real repo, main and linked
  worktrees, through the project), the remote's tasks on a branch, the
  draft selector (worktree on the final branch, remote, both, unparsable
  copies, detached HEAD, `master`, the shown copy unchanged), the Draft
  field and the start filters, comparing filters, the toolbar fit with
  and without Reset, restoring setups, the store's `worktree.changed`.
  `yarn lint` and `yarn test` pass.
- The real server and page (a scratch repo with a bare `origin`, a
  teammate's clone and a task-branch worktree; a throwaway script, not
  committed): a new pane showed "Draft: No" with no Reset and hid the two
  drafts (one only in a task-branch worktree, one only on
  `origin/tasks/d`), showing the tasks on unpushed local `main` and only
  on `origin/main`; removing the chip showed the drafts striped and
  offered Reset; "Draft: Yes" showed only them; merging the task branch
  into local `main`, switching the main checkout to another branch and
  back, and a fetch that brought a task to `origin/main` each updated the
  board with no reload; a setup saved with no filters opened with none,
  was left byte for byte until a change, and saved after Reset. The
  stripes were looked at in light and dark, on the board (with the hover
  tint) and in the Graph at 100% and 33% next to the blue and green
  glows.

- **Last round (subtly darker stripes, PR screenshots):** the new tone was
  looked at in the real app from this branch's build (the same scratch
  project, port 3111), light and dark, on the board with and without
  the pointer over a draft card and in the Graph next to the blue and
  green glows. `yarn lint` and `yarn test` pass. Seven screenshots are
  attached to the PR: the default "Draft: No" board, the board with the
  chip removed (light, dark), the Filter panel's Draft values, the
  Graph with draft nodes (light, dark) and the task dialog's Draft row.

### Key findings

- The page couldn't tell which branches a task's remote copies are on
  (one copy per task on the wire), so the server marks it per task.
- A worktree's `HEAD` is in its git folder, which for a linked worktree
  is outside the worktree, and git replaces the file, so the folder is
  watched.
- A project whose trunk is neither `main` nor `master` (e.g. `develop`)
  has only drafts: a new pane then shows "No tasks match the filters"
  until the chip is removed. Choosing the final branch is the follow-up.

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
- Stripes: 8px bands at 45 degrees, the second tone being the existing
  tertiary fill over the card (no new colour token); picked by eye in
  both themes. Hover and pressed tints lie over the stripes and stay
  visible. (Outdated: the tone is replaced by the next two points; the
  bands and angle stay.)
- **The stripes' second tone is darker than the card in both themes**
  (the user's decision after seeing the PR's screenshots, passed on by
  the orchestrator; it overrides "lighter in the dark theme" above). The
  user's words: "i looked at screenshots and i change my mind, the
  stripes should be darker in dark mode and darker in light mode".
- **The darker tone is only slightly darker** (the user's decision,
  passed on by the orchestrator during this round; it overrides the
  orchestrator's "clearly visible"). The user's words: "the change in
  tone should be smaller, stripe color should be closer to original
  background". The earlier tertiary-fill stripes were already too strong
  for the user, so the step is smaller than theirs in both themes.
- The darker tone is a new theme token for the draft stripes: `#f3f3f6`
  in the light theme (the card is white; the old tone came to about
  `#eeeeef`) and `#141416` in the dark theme (the card is `#1c1c1e`; the
  old tone was lighter, about `#313133`). Picked by eye in the real app
  at 2x: subtle, the pattern still made out when looking at the card, on
  the board and in the Graph; the text and the status chip read as on a
  plain card, and the hover tint shows over the stripes. A first try
  with a strong contrast (`#e3e3e8` and `#0a0a0b`) was dropped after the
  user's words above.
- Known cost of a subtle darker tone in the light theme: it's nearly the
  page's own background, so in the Graph, where a draft node has no
  column around it, the dark bands blend into the canvas at the card's
  edge and the edge looks dashed.
- The final branch is read when the project starts being watched, like
  its GitHub URL: a project that gets a `main` later shows it after the
  next watch (a reload). Following it live was left out as not worth the
  moving parts.
- Reset compares filters ignoring their order.
- "No tasks yet" now depends only on the project having no tasks, since
  a new pane always has a filter.
- The task dialog got a "Draft" row ("Not on the final branch yet"), as
  it was nearly free.
- The task's title was changed to the new naming, as the orchestrator
  allowed.

### Follow-ups

- Choosing the final branch per project (a setting), for projects whose
  trunk isn't `main` or `master`.
- Reading the local final branch from git when no worktree has it
  checked out.
- The board toolbar's documented example widths (which step applies at
  which pane width) were measured with no filters; with the start's chip
  they shift a little and weren't re-measured.
