---
title: Make a Graph card the root with Shift+click
version: 8
type: feature
status: in_progress
updatedAt: 2026-11-05T18:39:50.027Z
createdAt: 2026-11-05T18:25:49.694Z
summary: >-
  Shift+click anywhere on a Graph task card (its id button included), or
  Shift+Enter on its focused title, makes that task the pane's root
  through the combobox's own path (same Links and zoom, the new root's
  start view), without opening the dialog or selecting text; the root's
  own card and placeholders do nothing, Shift with another modifier
  isn't the gesture, and the board's cards are unchanged.
areas: [web]
tags: [graph]
related: [h4ByUELIYc0AyrpNtAy2g, Qp1uxuDd7eIfVjAQmbcHJ]
blockedBy: []
pr: 50
---

## Definition

### Goal

Let the user move around the Graph quickly: to look at a task's own
neighbourhood, they shift-click its card instead of typing its title
into the root combobox.

### Context

- The Graph view (h4ByUELIYc0AyrpNtAy2g) shows a root task, picked in
  the root combobox of the pane's controls row, and the tasks it links
  to, as the board's task cards. A click on a card opens the task
  dialog (the focus goes back to the card when it closes); dragging the
  background pans.
- Picking a new root keeps the zoom and the Links settings, and starts
  the view on the new root: centred when the graph has rows above it,
  otherwise 24px from the top (Qp1uxuDd7eIfVjAQmbcHJ).
- Board cards are the same component, but this is about the Graph only.

### User's decisions

- "Change the Graph root to the card clicked with Shift + left mouse
  button."
- Review round 1 of PR #50: "can we have a history of root nodes in
  memory? and then have undo and redo buttons like in a browser to go
  back and forth?" This moves the history of roots into scope (the
  orchestrator's defaults for it are under "Review round 1" in the
  report).

### Behaviour

- **Shift+click** on a task card in the Graph makes that task the
  pane's root, exactly as if it had been picked in the root combobox:
  the combobox shows its title, the graph is rebuilt from it with the
  same Links settings and zoom, and the view starts on it as for any
  newly picked root. It doesn't open the task dialog, and the browser
  doesn't select text or do anything else with the shift-click.
- **Where on the card** (my default): the same places a plain click
  opens the dialog from; the card's own buttons (e.g. the id's copy
  button) keep their plain click, and shift-clicking them makes the card
  the root too, if that's simple; otherwise they're left as they are.
- **The root's own card:** shift-clicking it does nothing (it's already
  the root).
- **Placeholder nodes** (an id with no task, or one whose file can't be
  read): shift-click does nothing; they can't be roots.
- **Keyboard** (my default): Shift+Enter on a focused card does the
  same, so it isn't mouse-only; Enter alone still opens the dialog.
- **Plain click, other panes, the board:** unchanged. Only the pane
  whose card was shift-clicked changes its root.

### Out of scope

- Any visible hint for the gesture beyond the docs. (A back/forward
  history of roots was out of scope too, until review round 1 moved it
  in.)

### Docs

- `AGENTS.md`: Shift+click (and Shift+Enter) on a Graph card makes it
  the root.

### Done when

- Shift+click (and Shift+Enter) on a Graph task card makes it the root
  as described, a plain click still opens the dialog, and placeholders
  and the root's own card do nothing.
- New logic, if any (e.g. deciding what a click does), comes with
  tests.
- The report has screenshots of a graph before and after a
  shift-click, in light and dark.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

Shift+click (and Shift+Enter) on a Graph task card makes it the pane's
root, exactly as a pick in the root combobox. A plain click still opens
the dialog, and the board's cards behave as before.

### What was done

- The shared task card takes an optional "make root" handler, which
  only the Graph's nodes get. With it, Shift + a click anywhere on the
  card is caught in the capture phase, before the title button and the
  subtitle's buttons. So a shift-click on the id button makes the card
  the root and copies nothing, and nothing opens the dialog. Shift +
  mouse down is prevented too, so the page's text selection isn't
  extended and the focus doesn't move. Shift+Enter on the card's title
  button does the same; the click Enter would make is prevented, so the
  dialog doesn't open.
- The Graph view turns the gesture into the combobox's own `setRoot`
  call: the same Links settings and zoom, the pan reset to the new
  root's start view, and the combobox shows the new title. A
  shift-click on the root's own card changes nothing (no dialog, no
  re-pick). Placeholder nodes have no handler, so they do nothing.
- Focus: the canvas is keyed by the root, so a new root replaces it,
  along with the focused card. When the focus was in the graph as the
  root changed (Shift+Enter), the new canvas focuses the new root's
  card once it's laid out, without scrolling, so the start view stays.
  A root picked in the combobox, or by a mouse shift-click while the
  focus is elsewhere, leaves the focus where it was.
- Pure logic with tests: what counts as the gesture (Shift alone) and
  what root it picks (none on the root's own card).
- AGENTS.md documents the gesture in the Graph's Canvas paragraph.

### How it was tested

- `yarn lint` and `yarn test` pass (7 new tests).
- In headless Chrome against this repo's tasks (standalone server on
  port 3600, browser build), with the root "Add a Graph view of how
  tasks relate":
  - A shift-click on a child card's body made it the root: the
    combobox showed its title, no dialog opened, no text was selected
    and the focus stayed in the combobox.
  - A shift-click on the root's own card changed nothing.
  - A shift-click on another card's id button made that card the root
    and copied nothing; a plain click on the id copied it.
  - A plain click on a title opened the dialog.
  - Shift+Enter on a focused card made it the root and focused the new
    root's card, with no dialog. Enter alone then opened the dialog.
- Screenshots (the blue outline marks the card about to be
  shift-clicked; it was added by the script, not the app):
  - `s1-01-before-light.png`, `s1-02-before-dark.png`
  - `s1-03-after-dark.png`, `s1-04-after-light.png`

### Decisions

- Shift with Ctrl, Alt or Cmd isn't the gesture: those clicks behave
  as before (they open the dialog), so modifier combinations the OS or
  browser may use are left alone.
- The card's own buttons: a shift-click on them makes the card the
  root too (the orchestrator's default). It was simple, since the card
  catches the click before its buttons.
- Shift+Enter (the orchestrator's default) is handled as a key press on
  the title button rather than relying on the click Enter makes
  carrying the Shift key, which browsers don't promise.
- The new root's card gets the focus only when the focus was in the
  graph. Otherwise a keyboard user would lose the focus to the page
  when the canvas is replaced; a combobox pick keeps its focus as
  before.
- Shift+Space isn't handled specially. The browser makes a click on key
  release, and if that click carries Shift, it's the gesture.
