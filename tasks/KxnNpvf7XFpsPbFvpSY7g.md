---
title: Fetch the project's remote every 60 seconds, with a fetch button in the top bar
version: 8
type: feature
status: in_progress
updatedAt: 2026-11-12T09:35:09.647Z
createdAt: 2026-11-12T09:32:28.538Z
summary: >-
  While a project is open, gittasker runs git fetch on its origin remote
  every 60 seconds, and the project page's top bar gets a button that
  fetches at once and a note saying how long ago the last fetch was.
  The first step towards two developers seeing each other's tasks
  without pulling.
areas: [server, web]
related: [OUtQETr7TcdRIBzbrsHcl]
blockedBy: []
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

### Out of scope

- Reading task files from remote branches and showing them on the
  dashboard: the follow-up this task prepares.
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

## Report

### Summary

Work started: reading the server, the project store and the top bar.
