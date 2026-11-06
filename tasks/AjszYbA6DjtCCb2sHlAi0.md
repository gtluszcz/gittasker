---
title: Remember each project's dashboard setup
version: 8
type: feature
status: to_do
updatedAt: 2026-11-06T08:49:19.028Z
createdAt: 2026-11-06T08:47:26.629Z
summary: >-
  Opening a project should bring back its dashboard exactly as it was left:
  the panes, their views and every pane's settings, filters included. The
  setup is kept per project through two new window.native functions (read
  and write), in a versioned JSON file in the app's data folder on desktop
  and in localStorage under a gittasker_ key in the browser.
areas: [web, app]
related: [ZgOxmWCUqcGOgzpjaWDtK, U960ZmVbpr4Od7RTmpbqh, h4ByUELIYc0AyrpNtAy2g, 4xDK3Xqv8c7Ibvs4no8vq]
blockedBy: []
---

## Definition

### Goal

The user arranges a dashboard for each project (panes, views, filters,
groupings) and wants it back the next time they open that project. Today
all of it is lost on a reload or a restart.

### Context

- Today the pane screen's state (arrangement, each pane's view and
  settings) lives in memory only and was deliberately never stored
  (ZgOxmWCUqcGOgzpjaWDtK). A reload starts with one board pane. This task
  reverses that decision, at the user's request.
- Today one pane screen is shared by every project: going to another
  project keeps the arrangement, and filters are dropped because they
  belong to the project they were set on (U960ZmVbpr4Od7RTmpbqh). After
  this task each project has a setup of its own.
- Features that differ between the browser and Electron go through
  `window.native`, which each host fills in. The page isn't trusted by
  Electron's main process, so whatever the main process does for the page
  must be limited to this job.
- Task files are read by one zod schema per format version plus pure
  migrations to the latest version (4xDK3Xqv8c7Ibvs4no8vq). This task
  uses the same approach for a different file.

### User's decisions

- "After opening the project I want it to look, all the panes and filters
  set, exactly the same as the last time I was using it."
- `window.native` gets two new functions, one to read and one to write the
  dashboard preferences.
- A context high up in the app holds the current setup. Each control
  changes the state in that context, and a change triggers a save.
- In the browser the setup is kept in localStorage, under a key prefixed
  with `gittasker_`.
- On desktop it's kept in a JSON file in the app's data folder.
- The stored format is versioned just like tasks, so it can change later,
  with the same rules: a zod schema for each version, and migrations to
  the latest version.

### Behaviour

- Opening a project shows the setup it had when last used: the pane
  arrangement and the sizes of the splits, each pane's view, and every
  pane's settings.
- For a Board pane that means filters, columns and sections fields,
  layout, closed columns and card subtitle. For a Graph pane: root, Links
  settings, card subtitle, zoom, pan and history of roots.
- This holds after navigating away and back, after a reload, and after
  quitting and reopening the app.
- Each project keeps its own setup. Changing one project's dashboard
  never changes another's. A project with nothing saved starts with one
  board pane, as today.
- Every change is saved without the user doing anything, including one
  made just before closing the window or quitting (my default: saves may
  be grouped so a drag or a pinch doesn't write constantly, but the last
  change is never lost).
- A saved setup can name things that are gone, and that must not break the
  page: a Graph root whose task no longer exists shows the usual empty
  state, and a filter or closed column for a group with no tasks stays
  harmless. A setup saved in a window of another size is fitted by the
  panes' usual rules.
- If the stored data can't be read (damaged, or written by a newer
  version), the project opens with the default setup and the page keeps
  working. My default: the unreadable data is kept as a backup rather than
  overwritten, and the problem is logged.
- A file or localStorage from an older version is migrated when read.
- Removing a project from the welcome page also removes its saved setup
  (my default).
- Two windows on one project: the last save wins (my default).

### Out of scope

- The theme: it isn't per project and stays unsaved, as the user decided
  earlier (zKFFfRdxw3Om5fq2T0Ong). My default, as the request names only
  panes and filters.
- Which task dialog is open, and the scroll position of a Board pane (my
  default). The Graph's pan is included because it's already pane state.
- Sharing a setup between devices, or between the browser and desktop.

### Docs

- AGENTS.md: the new `window.native` functions, the stored format and how
  to add a version, and the places that now say the pane screen, filters
  and other pane state are never stored.

### Done when

- With several panes, filters and Graph settings set up in a project, that
  project looks the same after a reload and after restarting the app, in
  both the Electron and the browser builds.
- Two projects keep different setups.
- A project with no saved setup, and one whose stored data is unreadable,
  opens with one board pane.
- On desktop the setup is in a JSON file in the app's data folder, with a
  format version. In the browser it's in localStorage under a key starting
  with `gittasker_`.
- Parsing, migrating and failing on bad data have tests; `yarn lint` and
  `yarn test` pass.
