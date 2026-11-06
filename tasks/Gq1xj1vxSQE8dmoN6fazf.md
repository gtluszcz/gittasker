---
title: Switch between dashboard profiles in a project
version: 8
type: feature
status: in_progress
updatedAt: 2026-11-06T09:41:48.029Z
createdAt: 2026-11-06T09:39:09.201Z
summary: >-
  A profile switcher next to the Auto / Light / Dark picker: each project has
  named saves of its dashboard, always a Default one and any others the user
  adds or removes. Changes save into the current profile, and all of them
  live in the project's dashboard file, in a new format version.
areas: [web]
related: [AjszYbA6DjtCCb2sHlAi0, ZgOxmWCUqcGOgzpjaWDtK, zKFFfRdxw3Om5fq2T0Ong]
blockedBy: []
---

## Definition

### Goal

The user wants several dashboards per project, for example one for
planning and one for following workers, and to move between them without
rearranging panes and filters each time.

### Context

- Since AjszYbA6DjtCCb2sHlAi0, a project keeps one dashboard setup: every
  change is saved, and the project reopens exactly as it was left. On
  desktop it's one file per project in the app's data folder, in the
  browser one localStorage key per project, each with a format version on
  the file, read by one zod schema per version with migrations to the
  latest.
- The top bar's right end has the theme picker (Auto / Light / Dark),
  which isn't per project. The project page puts its own part on the bar's
  left.
- Electron has no `window.prompt`, so asking for a name needs a control of
  the app's own. `window.confirm` works in both hosts.

### User's decisions

- A profile switcher goes next to the Auto / Light / Dark controls.
- "Profiles are per project saves of the dashboard state."
- There's always a default profile, and the user can add more.
- Any change to the dashboard is saved in the current profile. After
  switching to another profile, saves go to that one.
- "Any changes before switch should be saved to the old profile, then the
  switch."
- Profiles are saved in the project's file.
- Profiles can be added and removed, except the default one.

### Behaviour

- On a project's page, a switcher in the top bar, next to the theme
  picker, shows the current profile's name and opens a menu of the
  project's profiles, with the current one checked. It looks and works like
  the app's other dropdowns and has the same control size. The welcome page
  has no project, so it shows no switcher.
- Picking a profile shows its dashboard at once: its panes, views and every
  pane's settings, as they were left. Nothing from the previous profile
  carries over, and any change not yet saved goes to the previous profile
  first, so no change is lost, including a Graph pan or zoom in progress.
- Every project starts with one profile, "Default". It's always first in
  the menu, and the others follow in the order they were added (my
  default).
- Add profile: the menu has an action that asks for a name inside the app,
  then creates the profile and switches to it. My default: a new profile
  starts as a copy of the dashboard on screen, like a split pane starts as
  a copy of the pane it came from.
- Names are trimmed, can't be empty, and must differ from the project's
  other profiles, ignoring case, "Default" included. The user is told why a
  name isn't accepted, and the profile isn't created. A long name is cut
  short in the top bar, with the whole name on hover (my default).
- Remove profile: every profile but Default can be removed, after a
  confirmation naming it. Removing the current one switches to Default (my
  default). Default offers no remove action.
- The current profile is remembered per project: reopening a project, a
  reload or a restart brings back the profile that was current, as it was
  left. Going to another project shows that project's own profiles.
- Profiles belong to one project: another project's aren't listed or
  changed.
- Removing a project removes all its profiles, as it already removes its
  setup.
- The stored format gets a new version holding the profiles and which one
  is current. An existing setup migrates to the version's Default profile,
  so nobody loses their dashboard. This needs a schema and a migration like
  every version. If the stored data can't be read, the project opens with
  Default only, and the data is kept as it is today.
- A profile that can't be read inside an otherwise readable file doesn't
  stop the others from opening (my default).
- Unchanged: the theme picker, and a project's behaviour with only Default,
  which looks as it does today apart from the switcher.

### Out of scope

- Renaming profiles (my default: the request names adding and removing
  only).
- Sharing profiles between projects, or a template for new projects.
- Saving the theme in a profile.

### Docs

- AGENTS.md: the top bar, the stored format and its new version, and what
  a profile holds.

### Done when

- A project can have several profiles, each with its own panes and
  filters, and switching between them shows each as it was left.
- A change goes to the current profile only, and a change made right
  before switching isn't lost.
- Default can't be removed; another profile can, and removing the current
  one shows Default.
- The current profile and all profiles survive a reload and a restart, in
  the Electron and the browser builds.
- A project saved before this task opens with its dashboard as Default.
- The format's new version, its migration and the profile rules have
  tests; `yarn lint` and `yarn test` pass.
