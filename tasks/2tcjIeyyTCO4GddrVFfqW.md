---
title: Copy a task's full id to the clipboard by clicking it
version: 7
type: feature
status: finished
updatedAt: 2026-11-03T12:51:38.728Z
createdAt: 2026-11-03T12:40:52.873Z
summary: >-
  A click on a task's id (the card's Id subtitle item, the dialog's Id row)
  copies the full id via the new window.native.copyToClipboard (Electron:
  main-process clipboard over IPC; browser: navigator.clipboard, secure
  context only), showing a brief "Copied" or "Couldn't copy" over the id
  and in a live region. Cards are no longer one button: the title is the
  card's button and a click elsewhere on the card opens the dialog too
  (redundant click pattern), so the id can be a button of its own.
areas: [web, app]
related: [W0sOFkLWlZpslcEl8bIyU, gsbfYLD1DJR5P7phH96Vs]
pr: 39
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

Done, in PR #39: a click on a task's id, on a card's subtitle or in the
task dialog's Id row, copies the full id through a new
`window.native.copyToClipboard`, with a brief "✓ Copied" (or a red
"Couldn't copy") over the id. Cards are no longer one button: the title
is the card's button and a click elsewhere on the card opens it too.

### What was done

- `window.native.copyToClipboard(text)`, in both hosts. Electron: the
  preload invokes a new IPC channel and the main process writes the text
  with Electron's `clipboard.writeText` (async in Electron 45), rejecting
  anything but a string. Browser: `navigator.clipboard.writeText`,
  rejecting with a clear error outside a secure context (plain HTTP from
  another host), where the Clipboard API doesn't exist.
- A shared copy-id button for the card's Id item and the dialog's Id row.
  It shows the id (8 characters on cards, the full id in the dialog) and
  copies the full id; for 1.5 s it shows "✓ Copied" or a red
  "Couldn't copy" over the id, in the same text size, keeping the id's
  width; a live region tells screen readers. On hover it gets a rounded,
  chip-like highlight with room around the id (negative margins, so
  nothing moves and cards don't get taller), a pointer cursor and a focus
  ring of its own. Hover text: on cards the full id and "Click to copy the
  full id", in the dialog "Click to copy". A failure is also logged to
  the console.
- The feedback timing is a small tested controller (copied/failed, back
  to idle after the delay; a new click restarts it and only the latest
  copy's outcome shows; nothing after unmount).
- The card's new structure (see Decisions).
- `AGENTS.md`: the new `window.native` function, the card's structure,
  copying ids in the Card subtitle and Task dialog descriptions.

### How it was checked

- `yarn lint` and `yarn test --force` pass (5 new tests).
- Browser build, standalone server on port 3190 with a temporary data
  folder, headless Chromium (Playwright from a scratch folder, not a
  project dependency), light and dark: clicking the card's id puts
  `2tcjIeyyTCO4GddrVFfqW` on the clipboard (read back with
  `navigator.clipboard.readText()`) and opens no dialog; the live region
  says "Copied", then clears after 1.5 s; a click on the card's corner
  and on the title open the dialog; in the dialog a click on the id copies
  it and the dialog stays open; Escape closes it and the focus goes back
  to the card's title. Keyboard: Tab from the card's title reaches the
  id, Enter copies (no dialog), Shift+Tab and Enter on the title opens
  the dialog. A host copy that rejects shows "Couldn't copy".
- Electron (`app` built, run with `SERVER_PORT=3191`, a temporary
  `--user-data-dir` and remote debugging on 3192, driven over CDP; not
  `app dev`, whose Vite port 5174 was off limits): `window.native.target`
  is `electron`; the card's id and the dialog's id both put the full id
  on the system clipboard (read with `pbpaste`, the user's clipboard
  restored afterwards), the card opened no dialog and the dialog stayed
  open; `copyToClipboard(42)` is rejected by the main process.
- Screenshots (local, not committed): the confirmation on a card and in
  the dialog, in both themes and in Electron, the failure, the hover
  highlight and both focus rings. The Electron ones were taken before the
  highlight got its padding.

### Decisions

- **Card structure** (the user asked for one): the card is an `li`
  holding the title as a real `<button>` (the card's keyboard and
  screen-reader control, named by the title, focused again when the
  dialog closes) and the subtitle, whose id is a sibling `<button>`. A
  click anywhere else on the card (padding, subtitle text, the worktree)
  opens the dialog through a click handler on the `li` that ignores
  clicks on buttons: the "redundant click" card pattern (Heydon
  Pickering, Inclusive Components, "Cards"). Mouse users get the same
  whole-card target as before; keyboard users Tab to the title (Enter
  opens) and then to the id (Enter copies). The title button draws the
  focus ring around the whole card with an inset overlay that lets clicks
  through, so it looks as before. Rejected: a stretched invisible overlay
  button over the card, because it would swallow the subtitle's hover
  texts (type, worktree, chips); a `div role="button"` card with nested
  buttons, which is also invalid nesting for assistive tech.
- The card's hover and pressed tints are left off while the pointer is on
  the id button, which has its own highlight, so pressing the id doesn't
  look like pressing the card. The card text is `select-none`, as the
  old button's text effectively was.
- Electron copies in the main process, not the preload: Electron's
  `clipboard` module isn't available to a sandboxed preload. The browser
  uses no `execCommand('copy')` fallback (deprecated); outside a secure
  context the copy fails visibly instead.
- The id's highlight (hover, pressed, feedback) is rounded like the
  chips and has padding around the text, after the user said the id
  didn't fit the first, tighter highlight. It stays a highlight, not a
  chip at rest, so cards look as before until hovered.
- The feedback text is in the subtitle's or dialog's font (not
  monospace), with a check mark for success and the system red for a
  failure; 1.5 s.
