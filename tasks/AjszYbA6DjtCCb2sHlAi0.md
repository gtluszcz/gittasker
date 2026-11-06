---
title: Remember each project's dashboard setup
version: 8
type: feature
status: finished
updatedAt: 2026-11-06T09:32:46.379Z
createdAt: 2026-11-06T08:47:26.629Z
summary: >-
  Each project now opens with the dashboard it was left with: panes, split
  ratios, views and every pane's settings, filters, Graph pan, zoom and
  history included, after navigating, a reload or a restart. The setup is
  saved through window.native.readDashboard and writeDashboard, one versioned
  JSON document per project with a zod schema per version: a file in the
  dashboards folder of the app's data folder, or localStorage under
  gittasker_dashboard_<id> in the browser.
areas: [web, app, server]
related: [ZgOxmWCUqcGOgzpjaWDtK, U960ZmVbpr4Od7RTmpbqh, h4ByUELIYc0AyrpNtAy2g, 4xDK3Xqv8c7Ibvs4no8vq]
blockedBy: []
pr: 55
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

## Report

### Summary

Finished. A project's dashboard comes back as it was left after navigating, a
reload and a restart, in the browser and in Electron, and each project keeps
its own. After review each project's setup became a file of its own with the
version at the top of that file (below, Decisions). Checked in the real app in
both hosts.

### What was done

- The pane screen moved from one state for all projects to one setup per
  project: the route's loader reads it, the project page holds it in a store
  shared through the existing context, and any change saves it 300ms after the
  last change, or at once when leaving the project or the page. Opening a
  project writes nothing.
- Two new `window.native` functions, `readDashboard(projectId)` and
  `writeDashboard(projectId, setup)`, where `setup` is text and `null` removes
  it. Removing a project from the welcome page removes its setup.
- The stored format: one document per project, `{ version, screen }`, one zod
  schema per version with a literal `version`, a chain of pure migrations, and
  a step after parsing that drops names that no longer exist in the code.
  Version 1 is the only version.
- Desktop: `dashboards/<project id>.json` in the data folder, written
  atomically, in order. The main process accepts only 12-hex project ids, builds
  the path from nothing else, and stores only JSON objects under 1,000,000
  characters. Removing deletes that one file. Quitting waits for writes in
  progress.
- Browser: localStorage, `gittasker_dashboard_<project id>`, holding the same
  document.
- The Graph's pan and zoom still stay out of the setup while they change. A
  view can register what it holds back, and the immediate save collects it
  first, so a pan just before leaving isn't lost.
- With a setup per project, the board's filters and closed columns no longer
  record which project they belong to.
- zod was added to the web package (it was only in `filesystem`). The atomic
  write in the server's data store is now a function the app shares, and the
  server gained `isProjectId`, so `server` is in `areas`.
- AGENTS.md: the new functions, the format, how to add a version, and every
  place that said the screen or its settings are never stored.

### Key findings

- Verified by driving the real pages over the DevTools protocol, with scratch
  projects and scratch data folders; the user's real data folder has no
  `dashboards` folder.
  - Browser build and Vite dev (so React's StrictMode too): a board and a graph
    with every setting changed came back the same after a reload, two projects
    kept different setups, damaged, newer-version and wrong-shape data opened
    one board pane and were kept and logged, and removing a project removed
    its setup. A pan and zoom made inside their 200ms wait survived a reload
    and an immediate click on "Projects". The web code and the browser host
    didn't change in the per-file rework, so these weren't rerun after it.
  - Hot updates of the setup store, the provider, the context module, the
    project store and the Graph view kept the panes, the connection and saving.
  - Electron (built app, its window at 1500x900, with a scratch `userData`),
    rerun on the per-project files: the same arrangement after a reload and
    after quitting and relaunching; a change made right before quitting or
    closing the window was saved; one project's save left the other's file
    byte for byte; bad ids and bad setups were rejected over real IPC; a
    newer-version file and a damaged file each opened one board pane, stayed
    untouched by opening and were kept at the first save; removing a project
    deleted only its file. Before the rework, close and quit were also each
    run 5 times, all saved; that part of the save path didn't change.
- The first Electron run found a real bug: quitting with nothing to save hung
  the app. `settled()` resolved in a microtask while Electron was still calling
  off the quit it had just been asked to delay, so the new `app.quit()` was
  ignored. It's now deferred with `setImmediate`, and quitting from the welcome
  page is part of the run.
- Not covered: `yarn workspace @monorepo/app dev` itself, because it uses the
  real data folder (the app was run from its build through a small wrapper
  setting `userData`), a packaged `.dmg`, and two real windows at once, since
  the app has no way to open a second one; concurrent writes to different
  projects are covered by a test on real files.
- `window.close()` from the page's own script loses a write made in the same
  moment, though a real window close doesn't. Nothing in the app calls it.

### Decisions

- The user's decision in review, replacing a shared file with a version on each
  entry: "should be version per file, no version per project needed", then "we
  can go one file per project". So each project's document is a file of its own
  with one top-level `version`, and nothing else has a version. A plan in
  between for one document for all projects was dropped before any of it was
  built.
- Two windows on different projects write different files, so they can't touch
  each other, with no merging or locking. Two windows on one project: the last
  save wins.
- Unreadable data stays under an `unreadable` key in the project's own document,
  rather than a `<project id>.unreadable-<time>.json` next to it. It's the
  simplest across both hosts: it's a few lines in the page, while a backup beside
  the data needs a third thing to say over `window.native` (the page knows the
  data is unreadable, only the host can move it), plus a move on desktop and an
  equivalent key in the browser. Every host stays a plain store, two windows
  can't overwrite each other's backup, and it's written only at the first save,
  so just opening a project changes nothing. It goes when the project is removed,
  with the file. The whole-file set-aside of the first design is gone: a damaged
  file is just this case.
- Text over `window.native`, not objects: the web owns the format, so a damaged
  localStorage value and a damaged file take the same path, and the main process
  never needs the web's schemas. The file still holds formatted JSON: the main
  process parses what it stores.
- Schemas check shape only. Board field ids and subtitle items are plain strings
  there and are checked afterwards against the code, so "adding a field or item
  is one entry" stays true with no new version. Adding a view does need a new
  version, and a round trip test fails if one is added without a schema.
- The context sits on the project page, above every pane, rather than in the
  app's root component: keyed by project id, it remounts for another project,
  so nothing can carry over.
- With no version 2 yet, the migration chain is shown by tests of the shared
  parsing function with made-up versions, rather than by inventing a real
  migration.

### Follow-ups

- A window left open on a project that another window removes will save its
  setup back on its next change, leaving an unused file.
- `unreadable` data stays in the document until the project is removed; there's
  no other way to clear it.
