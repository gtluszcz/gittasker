---
title: Switch between dashboard profiles in a project
version: 8
type: feature
status: in_progress
updatedAt: 2026-11-06T10:23:19.593Z
createdAt: 2026-11-06T09:39:09.201Z
summary: >-
  A project now has named profiles of its dashboard: a switcher next to the
  Auto / Light / Dark picker lists them, always Default first, and adds or
  removes the others. Switching commits what views hold back into the old
  profile, then shows the new one as a whole new screen, in one save. The
  dashboard file is version 2, and a version 1 file migrates to Default. A
  file that's damaged or from a newer version is never overwritten: the
  project opens with Default, saves fail, and a line says why, because each
  host parses what it would overwrite as part of every save.
areas: [web, app]
related: [AjszYbA6DjtCCb2sHlAi0, ZgOxmWCUqcGOgzpjaWDtK, zKFFfRdxw3Om5fq2T0Ong]
blockedBy: []
pr: 58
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

## Report

### Summary

Works in the browser build, Vite dev and built Electron. Each project has
Default and any profiles added to it, each with its own panes and settings; the
current one survives reloads and restarts, and a version 1 file opens as
Default. After review the user replaced how unreadable data is handled: a
damaged or newer file is now left alone and every save fails with an error
(below, Decisions).

### What was done

- A profile switcher in the top bar, on a project's page only. It shows the
  current name (at most 12rem, cut short, the whole name on hover) and opens a
  menu of the profiles, with a remove button on each but Default and "Add
  profile…" at the end.
- Picking a profile runs what the views hold back on the old screen, changes
  the current profile, opens a new screen and saves once. All the profiles are
  one document, so the old profile's last change and the switch land together.
- Adding asks for the name in a small native dialog inside the app, which says
  why a name is refused and stays open. The new profile is a copy of the screen
  as it is then, held-back changes included. Removing asks with
  `window.confirm`; removing the current one shows Default.
- The dashboard format's version 2: `current` and `profiles`, a list of named
  screens, with one top-level version on the file. A schema and a migration from
  version 1 turn the old screen into Default. Opening still writes nothing, and
  a migrated file is written as version 2 by the next save. The schema also
  holds the profiles' rules: Default first, names unique ignoring case, and
  `current` one of them.
- Damaged data and a newer version now get one treatment. The project opens with
  Default alone, the stored data stays byte for byte, every save fails, and a
  line under the top bar says "Changes aren't being saved:" and why; it's logged
  too. Picking, adding and removing profiles are disabled with a tooltip saying
  why. The user goes on working in memory, the next save tries again, and once
  the data is fixed or removed by hand the save goes through and the line goes.
- Each save parses what it would overwrite first, in the host, in one step with
  the write: inside the main process's queue in Electron, synchronously in the
  browser. Data damaged or upgraded while the app is open is caught at the next
  save.
- `unreadable`, `keptUnreadable` and everything carrying them are gone, and so is
  per-profile damage, including the dimmed entries.
- Removing a project from the welcome page still deletes its data, whatever
  state it's in.
- The top bar has a second slot, right before the theme picker, which stays at
  the very end. Nothing floats over the page. In a narrow window that slot gives
  way first, and the bar stays inside the window.
- `DropdownMenu` gained `actions` and a per-item `action`, both of which can be
  disabled.
- AGENTS.md: the top bar, the format and its new version, what a profile holds,
  the new rule and the menu's new parts.

### Key findings

- Pane ids repeat between profiles, since a new profile copies them. A late
  write from an old view could therefore land on a pane of the same id in the
  new profile. So each screen on show has its own small store, and a retired
  one ignores every change, rather than relying on React unmounting in time.
- `<button>` with `display: flex` doesn't stretch to its parent, so a long name
  needed `max-w-full` on the trigger before it would cut short. It's a prop of
  this trigger only, so the board toolbar's measuring isn't affected.
- The parsing has to run in Electron's main process, so the parsing file now
  imports nothing of the page's, and writing a setup moved next to the profiles.
  The main bundle has no React in it.
- Electron wraps a rejected IPC call's message in its own text, which isn't fit
  to show the user. So the channel returns the reason as a value, and the preload
  turns it back into a rejection.
- Checked by driving the real pages over the DevTools protocol. Every check was
  rerun after the rule change, on fresh scratch projects and data in a private
  folder, from separate build outputs on free ports, with everything stopped
  afterwards. An earlier round's scratch folders had been shared with another
  worker, so its results are not relied on.
  - Browser build and Vite dev (React's StrictMode), the full flow: add, refused
    names, cancel, switch, a change right before a switch, a Graph pan and a zoom
    inside their 200ms wait landing in the old profile and not the new one, an
    open pane menu gone after a switch, reload, long names, the keyboard walk,
    removing, another project's own list, the welcome page, removing a project.
  - Both, the new rule: a newer version, bad JSON, a wrong shape, no version and
    one bad profile each opened with Default and the error, stayed byte for byte
    through saves and a reload, and had Add disabled. Data upgraded while open
    raised the error at the next save and kept the session; fixing it or removing
    it by hand cleared the error at the save after; removing the project deleted
    newer data.
  - Built Electron, with the data folder set to a scratch one before the app
    loads: a version 1 file opened as Default and wasn't written, and the first
    save kept that screen exactly; the real `window.confirm`; a change right
    before quitting; a restart. Then the new rule across real quits: a newer
    version, bad JSON, a wrong shape and one bad profile each stayed byte for byte
    through a change made right before quitting; the error shows no Electron
    wrapper text; and the same checks with the file changed while the app was
    open.
- The window narrow check was rerun too: the bar stays inside the window at 1000,
  600, 460 and 360px.

### Decisions

- The user's rule, which overrides the definition's "the data is kept as it is
  today" and "a profile that can't be read doesn't stop the others": "if the file
  is damaged then you open with default and leave the file alone, saves fail, we
  see errors. If the file is in newer version you do exactly the same. Each save
  first checks what it overwrites."
- One bad profile means the whole file is damaged. This is the orchestrator's
  reading of "the file is damaged", passed on for the user to check.
- Where the user is told: a line under the top bar, the same one the connection's
  error uses. It's always visible, needs no click and takes no room otherwise.
  The switcher was the other candidate, but a reason inside a closed menu is easy
  to miss.
- How a refusal reaches the page: `writeDashboard` rejects with the reason and
  the page shows it, the same path as any failed save, so a full disk shows the
  same line. The check is a real parse, shared from the web's `dashboardSetup`
  code, not a look at `version`.
- While a save is failing, for any reason, profiles are locked. The current
  profile stays enabled in the menu only so the menu has somewhere to put the
  focus.
- Opening never writes, also on a damaged file, and leaving without a change
  doesn't either. So a project opened on a bad file and left alone can't overwrite
  a file fixed by hand meanwhile. After a change, the session's state does win
  once the file reads fine again, as the rule says.
- Menu: extended `DropdownMenu` rather than building on `Popover`, so the
  switcher keeps every other menu's look and keys. The profiles stay
  `menuitemradio`; "Add profile…" and the removes are `menuitem`s, never
  checked. A menu item can't contain a button, so the remove is a sibling
  `menuitem` in a `role="none"` row. The keyboard walks every entry in order,
  the remove right after its profile, so it needs no key of its own and a screen
  reader meets it too. Rejected: a grid pattern (a different keyboard model from
  every other dropdown), and one flat "Remove X" list (twice as long).
- A profile is known by its name, with no separate id: names are unique ignoring
  case and renaming is out of scope. A rename could still keep this form.
- The name dialog is a native modal `<dialog>`, like the task dialog. The Add
  button stays enabled, so an empty name gets a reason rather than a dead button.
- No limit on a name's length beyond the file's size limit.

### Follow-ups

- Builds without this check can still overwrite. The installed app is one: it
  reads version 2 as a newer version, opens one board pane and, at the first
  change, rewrites the file as version 1 with the old text under `unreadable`.
  This build then reads that as a fine version 1 file and drops the key at its
  next save, so those profiles would be lost. It applies whenever an older build
  shares a data folder with this one, and can't be fixed from here: the older
  build has to be replaced.
- Removing `unreadable` also means a file that already carries that key from an
  earlier build loses it at the next save.
- Two windows on one project: the last save wins for the whole document, so a
  window opened before a profile was added drops that profile at its next save.
  The new check doesn't catch this, since the file reads fine. It's in AGENTS.md.
- A failed save is retried at the next change or on leaving, not on a timer, so
  after fixing a file the line stays until something changes.
- In a window under about 480px, a menu with a very long name is cut off at the
  left edge of the window.
- Renaming profiles, out of scope here.
