---
title: Copy a task's full id to the clipboard by clicking it
version: 7
type: feature
status: in_progress
updatedAt: 2026-11-03T12:42:42.648Z
createdAt: 2026-11-03T12:40:52.873Z
summary: >-
  Clicking a task's id, on a card's subtitle or in the task dialog, copies
  the task's full id to the clipboard, with a short confirmation. Copying
  goes through window.native, each host (Electron, browser) implementing it
  its own way.
areas: [web, app]
related: [W0sOFkLWlZpslcEl8bIyU, gsbfYLD1DJR5P7phH96Vs]
---

## Definition

### Goal

Make it quick to grab a task's id, to paste it into a prompt, a commit
message or another task, without selecting text by hand.

### Context

- Task cards can show an Id item in their subtitle (on by default): the
  first 8 characters of the id, monospace, with the full id on hover
  (W0sOFkLWlZpslcEl8bIyU, gsbfYLD1DJR5P7phH96Vs). The whole card is one
  button that opens the task dialog.
- The task dialog's side column has an Id row with the full id as text.
- Features that differ between the Electron app and the browser go through
  `window.native`, the web's one interface to its host, which each host's
  preload fills in (`AGENTS.md`, "`window.native`").

### User's decisions

- "Make the full id of a task copied to clipboard after clicking it, both
  on a card and in the task detail view."
- "Copying to clipboard should be injected by preload, since Electron and
  the browser do it differently": copying is a `window.native` function,
  implemented by both hosts. How each host copies is the worker's call.

### Behaviour

- **On a card:** clicking the id in the subtitle copies the task's **full**
  id (not the 8 characters shown) and does **not** open the task dialog.
  Clicking anywhere else on the card still opens the dialog. The id is
  reachable and usable from the keyboard too, and the card stays usable
  from the keyboard as before.
- **In the task dialog:** clicking the id in the Id row copies the full id.
  The dialog stays open.
- **Feedback** (my default): a short, unobtrusive confirmation that the id
  was copied (e.g. "Copied" in place of or next to the id for a moment),
  in both places. The hover text says that a click copies the id, along
  with the full id on cards. If copying fails, nothing breaks: the failure
  is shown briefly instead of the confirmation (my default).
- The id looks clickable on hover (e.g. pointer cursor, a subtle
  highlight), without changing how cards and the dialog look otherwise;
  cards don't get taller.
- Unreadable-file cards (the error strip) are unchanged (my default).
- Works the same in the Electron app and in the browser build, in both
  themes and both board layouts.

### Out of scope

- Copying anything else (titles, paths, links).
- Other ways to copy (context menus, keyboard shortcuts).

### Docs

- `AGENTS.md`: the new `window.native` function, and the copyable id in
  the Card subtitle and Task dialog descriptions.

### Done when

- Clicking the id on a card copies the full id without opening the
  dialog, and clicking the rest of the card still opens it.
- Clicking the id in the task dialog copies the full id.
- Both work in the Electron app (`app dev`) and in the browser build; the
  report says how this was checked (e.g. reading the clipboard after the
  click) and has screenshots of the confirmation.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

Started: reading the card, the task dialog and `window.native`.
