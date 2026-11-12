---
title: Fetch the project's remote every 60 seconds, with a fetch button in the top bar
version: 8
type: feature
status: finished
updatedAt: 2026-11-12T10:09:57.962Z
createdAt: 2026-11-12T09:32:28.538Z
summary: >-
  While a project with an origin remote is open, the server runs git fetch
  --prune on it at once and then 60 seconds after each fetch ends (30
  second timeout, never prompting), and the top bar shows a note and a
  Fetch button. The dashboard also reads the task files on every branch
  of origin from git's objects, when the project opens and after each
  fetch, and shows each task's newest copy, a remote one named by its
  branch. Also wrote the user's new worker rules into the skills:
  tasks/<id> branches in .agents/worktrees/<id>, pushed on every task
  file edit.
areas: [filesystem, server, web, repo]
related: [OUtQETr7TcdRIBzbrsHcl]
blockedBy: []
pr: 63
---

## Definition

### Goal

Keep a project's remote-tracking branches up to date without the user
running `git fetch`: gittasker fetches every 60 seconds while the project
is open, and the top bar shows when the last fetch was and has a button
to fetch now.

It's the first step of using gittasker in a small team (two developers,
each with their own clone and agents). Today one developer sees the
other's task changes only after pulling. The plan is for the dashboard to
read task files from remote branches too; that needs the remote branches
to be fresh, which is this task.

### Context

- Today gittasker never runs a git command that changes anything: it
  reads worktrees and task files, and the docs call the dashboard
  read-only. This task is the first exception, decided by the user: a
  fetch updates the remote-tracking branches in the repo's git folder. It
  never touches a working tree, a local branch or the index.
- A project is watched only while at least one page has it open, one
  watcher shared by all its pages (task OUtQETr7TcdRIBzbrsHcl). The
  fetching follows the same lifetime.
- Only the `origin` remote counts elsewhere in the product (the PR links
  use it), and this task keeps to it.
- The live state of an open project reaches the page over the websocket;
  REST is for commands and stored data.
- After this task alone, a fetch changes nothing the dashboard shows
  besides the fetch note itself: tasks are still read from worktrees
  only.

### User's decisions

- "write the code for fetching every 60 seconds, in the ui on top bar i
  want to see a button to fetch / refresh and an information how long ago
  was the last fetch".
- The server may run `git fetch` on the user's repo, although the
  dashboard was read-only until now.
- Added by the user after the first version was in PR #63, to be done in
  the same PR: "the task does not make sense for me without this 'Reading
  task files from remote branches, which is the next step of the plan',
  just add it to the same PR". Its behaviour is "Tasks from remote
  branches" below.

### Behaviour

Fetching:

- While a project is open in at least one page, the server fetches its
  `origin` remote with pruning (branches deleted on the remote go away
  locally), the first time as soon as the project is opened, then 60
  seconds after each fetch ends, whether it succeeded or not. When the
  last page leaves, the fetching stops with the watching; a fetch in
  progress then may finish or be stopped, but nothing is left running
  for long (my default).
- One fetch at a time per project, however many pages have it open.
- A fetch never asks for anything: no password, passphrase or host key
  prompt, in the terminal or in a window. If git would have to ask, the
  fetch fails instead. A fetch that takes longer than 30 seconds is
  stopped and counts as failed (my default).
- A project with no `origin` remote isn't fetched, and its page shows no
  fetch button or note (my default).
- A failed fetch (offline, no access, timeout) breaks nothing: the board
  and graph keep working, and the next fetch is tried on schedule.

The top bar, on a project's page only:

- A fetch button (an icon button with a refresh arrow, named "Fetch",
  the same size as the bar's other controls) and next to it a note saying
  how long ago the last successful fetch ended: "Fetched just now" under
  a minute, then "Fetched 1 min ago", "Fetched 2 min ago" and so on (my
  wording; hours and days if it ever gets that far). The note keeps
  itself current without a reload, and hovering it gives the exact time.
- They sit at the bar's right end, before the profile switcher (my
  default). In a narrow window the note gives way before the button.
- A click on the button fetches at once and restarts the 60 seconds.
  While a fetch is running, started by the timer or the button, the
  button shows it (e.g. the arrow turning) and is disabled, and the note
  says "Fetching…".
- Before the first fetch of a newly opened project ends, the note says
  "Fetching…" and no time (my default: the time of fetches made before
  the project was opened, or outside gittasker, isn't shown).
- After a failed fetch the note says "Fetch failed" in the app's alarm
  red, with git's reason on hover; the time of the last successful fetch
  stays available in that hover text. The next successful fetch brings
  the usual note back.
- Every page that has the project open shows the same state, live: a
  fetch started from one window shows as running in the other.
- A reconnect or a reload shows the current state at once, without
  waiting for the next fetch.

What must not change:

- The welcome page fetches nothing and opens no websocket.
- Opening a project is as fast as before: the page doesn't wait for the
  first fetch.
- Worktrees, local branches and task files are never changed by this.

Tasks from remote branches (the user's addition; the goal: two
developers, each with their own clone, see each other's task state
without pulling, so whatever a teammate pushed to any branch shows on the
dashboard after the next fetch):

- Besides the worktrees, the tasks of an open project are read from every
  remote-tracking branch of `origin` (not `origin/HEAD`), straight from
  git's objects, with no checkout and nothing written: the files in the
  top-level `tasks/` folder of the branch's tip, with the same id rule
  (the basename without extension) and the same parser as worktree
  copies.
- They're read when the project is opened (from the remote-tracking
  branches as they are then, without waiting for the first fetch) and
  again after every fetch that ends successfully, scheduled or from the
  button. A branch pruned by a fetch takes its copies with it. Changes
  reach every open page live over the websocket, like worktree changes;
  the welcome page and REST stay as they are.
- A project with no `origin` behaves exactly as before.
- Which copy is shown, the Latest snapshot rule extended (the
  orchestrator's defaults):
  - Remote copies join the same contest: the newest `updatedAt` wins,
    across worktrees and remote branches.
  - On equal `updatedAt`, a worktree copy wins over a remote one (nearly
    every task on `origin/main` equals the local copy, and only a local
    copy has a file to open); among remote copies, the branch name that
    sorts first.
  - "A copy that can't be parsed always wins" stays a rule for worktree
    copies only, since its reason is that such a copy is being edited. An
    unparsable remote copy is shown only when no other copy of that task
    parses and no worktree has it; it never beats a parsable copy or a
    worktree copy.
- How a remote copy shows (the orchestrator's default): wherever a task's
  worktree is shown (the card's Worktree item, the dialog's worktree and
  file path rows), a remote copy names its branch instead, e.g.
  `origin/tasks/abc`, so it's clear the copy isn't on this machine.
  Repo-relative links in its body are plain text, as where the host can't
  open files. Everything else (board grouping, filters, the Graph,
  blockers, unblocked marks, cycles) just sees the task.
- Opening a project stays fast with many branches: unchanged content
  isn't re-read needlessly, and reading the branches doesn't hold up the
  first snapshot noticeably.
- A branch or a task file that can't be read (a `tasks` that isn't a
  folder, a huge or binary file) breaks nothing else.
- No change to the task file format or to the dashboard setup's stored
  format.

### Out of scope

- A setting for the interval, or for turning the fetching off.
- Remotes other than `origin`.
- Pulling, merging or changing any local branch.
- Rules for agents about pushing task changes.

### Docs

- `AGENTS.md`: the fetching (when, what command, its limits, how its
  state reaches the page, the command to fetch now), the top bar's new
  controls, and that the dashboard is no longer strictly read-only on
  the git folder.
- `README.md`, if it describes the dashboard as read-only.
- For the remote branches: `AGENTS.md` (where tasks are read from, the
  Latest snapshot rule, the architecture and websocket sections, the
  tests), the plugin's README where it says what the dashboard shows, and
  the skills only if something in them becomes wrong.

### Done when

- With a project open, its remote-tracking branches follow the remote
  within about a minute with no action from the user, checked in the
  real app (Electron started the usual way, and the browser build)
  against a branch pushed or deleted elsewhere.
- The button fetches at once, shows the fetch running and is disabled
  meanwhile; the note shows how long ago the last fetch was and updates
  on its own.
- A failing fetch (e.g. offline) shows "Fetch failed" with the reason
  and recovers on the next success; nothing ever prompts.
- A project without `origin` shows no fetch controls and runs no fetch.
- Fetching stops when the project's last page closes.
- Two windows on one project show the same fetch state.
- The new logic (the schedule, the wording of the note) has tests, and
  `yarn lint` and `yarn test` pass.
- A task file pushed to any branch from another clone shows on the
  dashboard after the next fetch, named by its branch, and goes when the
  branch is deleted; the selection rule and the reading of branches have
  tests.

## Report

### Summary

Finished, in PR #63, with the user's addition (tasks from remote
branches); `yarn lint` and `yarn test` pass. While a project is
open, the server fetches its `origin` remote (with pruning) at once and
then 60 seconds after each fetch ends, and the project page's top bar has a
Fetch button and a note ("Fetching…", "Fetched just now", "Fetch failed").
The dashboard also reads the task files on every branch of `origin` and
shows each task's newest copy, wherever it is. During the task the user
also changed how workers use branches and worktrees; that's written into
the skills and `AGENTS.md`.

### What was done

- **Server, the schedule:** one schedule per watched project, started and
  stopped with its watcher. The first fetch starts at once (opening doesn't
  wait for it), the next 60 seconds after the previous one ended, succeeded
  or not; one at a time; "fetch now" restarts the 60 seconds and does
  nothing while a fetch runs; stopping aborts a fetch in progress. A project
  with no `origin` has no schedule.
- **Server, the command:** `git fetch --prune --no-recurse-submodules
  origin`, stopped after 30 seconds. It runs in its own process group, which
  is killed on a timeout or a stop, so the ssh it started doesn't live on.
  It can't ask for anything: no stdin, `GIT_TERMINAL_PROMPT=0`, the askpass
  programs emptied, `SSH_ASKPASS_REQUIRE=never`, `GCM_INTERACTIVE=never`,
  and the user's own ssh command with `-o BatchMode=yes` added.
- **Wire:** the fetch state (`running`, `lastSuccessAt`, `error`) is in the
  websocket's snapshot (`null` with no `origin`) and every change is a
  `fetch.changed` message to all of the project's pages. "Fetch now" is
  `POST /api/projects/:id/fetch`: 202, 404 for an unknown id, 409 when no
  page has the project open or it has no `origin`.
- **Web:** the project store keeps the fetch state; the top bar shows the
  note and, right after it, the Fetch button (a hand-drawn clockwise arrow,
  the controls' 22px square), before the profile switcher. While a fetch
  runs the arrow turns, the button is disabled and the note says
  "Fetching…". After a failure the note is "Fetch failed" in red with git's
  reason on hover. The hover text always has the exact time of the last
  successful fetch. The note redraws itself exactly when its text changes.
- **Tasks from remote branches (the user's addition):**
  - Reading: for every remote-tracking branch of `origin` but
    `origin/HEAD`, the regular files directly in the tip's top-level
    `tasks/` folder, straight from git's objects (`git for-each-ref`, then
    `git cat-file` in batch mode), with the worktrees' id rule and parser.
    Nothing is checked out or written. The number of git processes doesn't
    grow with the branches, and folders and files are remembered by git
    object id, so unchanged or shared content isn't read or parsed again.
  - When: as the project opens (not holding up the first snapshot) and
    after every successful fetch, before the fetch counts as ended.
  - Wire: one copy per task for the whole remote (the newest that parses,
    ties to the branch name that sorts first; an unparsable one only if
    none parses), in the snapshot and, whenever the list changes, as one
    `remote.changed` message with the whole list.
  - Which copy shows: the remote's copy replaces the worktrees' winner
    only when no worktree has the task, or both parse and the remote one
    is newer. A worktree copy that can't be parsed always stays.
  - How it shows: the card's Worktree item, the broken-file cards and the
    dialog name the branch (`origin/tasks/abc`, "not on this machine");
    the dialog's row is "Remote branch"; repo-relative links in a remote
    copy's body are plain text. The board, filters, Graph, blockers,
    unblocked marks and cycles just see the task.
  - No change to the task file format or the dashboard setup's stored
    format (the subtitle item keeps its id).
  - Docs: `AGENTS.md`, the plugin's README, and two sentences in the
    skills that had become wrong (`task-files` on which copy wins,
    `working-on-tasks` on why a pushed task file matters).
- **Tests:** the remote reader against real temporary repos (branches,
  slashes in names, pruning after a fetch, only regular files in the
  top-level folder, no folder, non-task, binary and huge files, the
  cache, no `origin`, a linked worktree), both steps of the selection
  rule with made-up copies, the store's remote tasks; and the schedule
  (fake timers), the command against real temporary
  repos (new branch, pruning, nothing local touched, failure reason,
  timeout, stop, batch mode passed to ssh), the note's wording and timing,
  and the store's fetch state.
- **Docs:** `AGENTS.md` (the fetching, the top bar controls, no longer
  strictly read-only, task branches and worktrees). `README.md` doesn't
  call the dashboard read-only, so it's unchanged.
- **Skills and repo (added by the user during the task):**
  - `working-on-tasks`: a worker works on `tasks/<task id>`, in a worktree
    its orchestrator created; it never renames or creates branches; on that
    branch it commits and pushes on every task file edit; on any other
    branch it never pushes on its own.
  - `orchestrating-tasks`: the orchestrator creates the worktree itself
    (`git worktree add .agents/worktrees/<task id> -b tasks/<task id> <main
    branch>`), starts the worker without the Agent tool's worktree
    isolation, and the worker's prompt sends it there; the PR comes from
    `tasks/<task id>`; verification and cleanup name that branch and
    folder; an existing folder or branch is reported to the user.
  - The plugin's README: the two skills' rows, the `.gitignore` entry a
    project needs, and that the dashboard fetches `origin` while a project
    is open.
  - `task-files` and `managing-tasks`: checked, nothing to change (they
    don't describe branches, pushing, fetching or the dashboard being
    read-only).
  - `.agents/worktrees/` added to `.gitignore` and to the root ESLint
    config's ignores (the only other place that named the old folder).
  - `claude plugin validate .` passes (only the expected `version` warning).

### Key findings

- **Checked in the real app** (throwaway repos with a local bare `origin`,
  plus this repo's real GitHub `origin` over SSH; headless Chrome for the
  browser build, the built Electron app driven over its debugging port):
  - a branch pushed from another clone appeared as a remote-tracking branch
    on the next scheduled fetch, 60.1 seconds after the previous one ended,
    with no action; a branch deleted on the remote was pruned;
  - a click on Fetch: "Fetching…", button disabled, then "Fetched just
    now"; two fetch-now requests in a row ran one fetch;
  - two windows on one project: a fetch started in one showed as
    "Fetching…" (button disabled) and then finished in the other;
  - an unreachable `origin`: "Fetch failed" in red, git's reason on hover,
    the board kept working; after the remote was put back, the next fetch
    brought the usual note back;
  - a repo with no `origin`: no button, no note, and the fetch command
    answers 409;
  - the server logged "Stopped watching" when the last page left;
  - widths 1100, 640, 560, 500 and 400px: the note shortens and disappears
    first; the page never scrolls sideways.
  - In Electron: the real repo, the throwaway repo and the repo with no
    `origin` were opened and showed the right note; the click, two windows
    and failure checks were made in the browser build only (same page
    code).
- **Remote tasks, checked in the real app** (a throwaway repo, a bare
  `origin` and a "teammate's" clone; the browser build in headless
  Chrome, and the built Electron app for the first point):
  - a branch pushed from the teammate's clone with an edited task, a new
    task and a file that isn't a task: after a click on Fetch the board
    showed the edited copy (newer than the local one), the new task and
    the unreadable file, all three named `origin/tasks/beta`; the same in
    Electron;
  - the dialog of the remote copy: "Remote branch origin/tasks/beta, Not
    on this machine", file `tasks/alpha.md`, and its repo-relative link
    as plain text;
  - the branch deleted on the remote: with no click, the next scheduled
    fetch took the three copies away and the local copy came back;
  - a reload showed the same; this repo (2 remote branches) showed its
    tasks from the worktrees as before, since every remote copy equals a
    local one.
- **Measured on this repo** (2 remote branches, 138 task files on them,
  69 distinct): the first read 93ms, a read with nothing new 25ms; it
  runs beside the first snapshot, not before it. The remote's list is
  647KB on the wire, about one worktree's worth.
- **Costs to know about:** the remote's list is sent whole in every
  snapshot and again whenever it changes (at most once per fetch), even
  where a copy equals the local one. With many more tasks that could be
  trimmed (send only copies that differ from a worktree's); not done.
  Many branches weren't measured (this repo has 2), only reasoned about:
  the git calls don't grow with them, the reading and parsing only with
  distinct files.
- A newly opened project shows the worktrees' tasks first and the
  remote's a moment later (one more message), rather than waiting.
- **SSH from a Finder-like launch:** Electron started through LaunchServices
  (`open`, so with the environment a Finder launch gets, not the
  terminal's) fetched this repo from GitHub over SSH. On this machine
  launchd gives GUI apps the same `SSH_AUTH_SOCK` as the terminal, and the
  key also works with no agent at all, so the feared failure doesn't happen
  here. It can still happen on a machine whose key needs a passphrase that
  no agent or keychain supplies: the fetch should then fail with ssh's
  "Permission denied" as the reason, since batch mode forbids asking.
- **Not exercised live:** that last case (a locked key with no agent). The
  session's sandbox refused a run with a custom ssh command. What's covered
  instead: a test shows the user's ssh command gets `-o BatchMode=yes`, and
  the unreachable-host failure showed the clean failure path end to end.
- Since a fetch runs every 60 seconds, the note says "Fetched just now"
  nearly all the time; "N min ago" shows only while the page is
  disconnected from the server. So the minutes wording is covered by tests,
  not seen in the app.

### Decisions

- **The note is in the bar's left slot, at its end**, the button first in
  the right slot, so they sit together before the profile switcher. First
  both were in the right slot, but then the project's name was cut short
  while the note still showed. Now the note takes only leftover room and
  goes first. The bar's existing minimum widths are unchanged.
- **Note before the button** ("Fetched just now ⟳ Default"), so the button
  stays next to the other controls when the note is gone.
- **Wording past an hour:** "1 hr ago", "2 hr ago", then "1 day ago", "2
  days ago", rounded down.
- **The failure's reason stays while the next fetch runs** (in the state;
  the note says "Fetching…"), so a page connecting meanwhile knows the last
  outcome. It's cleared by a success.
- **The Fetch button is also disabled without a connection:** the state
  would be stale and the command's outcome couldn't arrive.
- **A fetch-now request that fails is only logged** to the console; the
  only real cases are races (the project closed or lost its `origin`).
- **The remote's configured refspec is used**, not a fixed one, so a
  single-branch clone stays single-branch. A user who configured `origin`
  to fetch into local branches would get that; git refuses to update a
  checked-out branch either way.
- **Git's auto maintenance after a fetch is left on**, as for a fetch the
  user runs by hand.
- **The user's ssh command is kept** (`GIT_SSH_COMMAND`, else
  `core.sshCommand`, else `ssh`) with batch mode added, rather than
  replaced, so their keys and options still apply. `GIT_SSH` (a program
  name without options) isn't handled.
- **Fetch times use the server's clock**; a page whose clock is behind
  shows "just now".
- **Stopping at once:** when the last page leaves, a fetch in progress is
  killed (the orchestrator's default allowed either).
- **Remote copies, the orchestrator's defaults, for the user to confirm:**
  newest `updatedAt` wins across worktrees and remote branches; on equal
  `updatedAt` a worktree copy wins, and among remote copies the branch
  name that sorts first; an unparsable remote copy shows only when no
  copy of the task parses and no worktree has it; a remote copy names its
  branch where the worktree is shown.
- **The remote's copies are chosen in two steps** (the server picks one
  per task among the branches, the page compares it with the worktrees'
  winner), which gives the same result as one contest and keeps the wire
  small. Sending every branch's copies would be about a worktree's worth
  of data per branch.
- **The whole list is resent when it changes**, rather than per-task
  messages: simple, and it changes at most once per fetch.
- **A remote file over 1,000,000 bytes isn't loaded**; it shows as an
  unreadable copy ("File too large to read"). Worktree files have no such
  limit.
- **Symlinks in a remote `tasks/` folder are skipped**, like in a
  worktree.
- **The subtitle item is still called "Worktree"** in the eye button's
  menu though it can show a branch; renaming it is the user's call.
- **A fetch counts as running until the remote's tasks have been read**,
  so "Fetched just now" means the board is up to date too.
- **Skills (the orchestrator's defaults, as passed on):** worktrees in
  `.agents/worktrees/<task id>`; an existing folder or branch is reported
  to the user, never reused or deleted. Mine: a lone agent told to work on
  another branch doesn't create a task branch on its own.

### Follow-ups

- Send only the remote copies that differ from a worktree's, if projects
  grow large.
- The dashboard shows a remote copy's branch but not who pushed it or
  when; and the board has no filter for "only on the remote".
- If "Permission denied" turns up for a user with a locked key, the
  dashboard could say what to do (`ssh-add`); nothing is built for it.
- A page whose fetch-now request fails shows nothing; a visible message
  would need a place in the bar.
- This task's own worker was started the old way (a worktree under
  `.claude/worktrees`, its branch renamed to `tasks/<id>`), before the new
  rule existed.
