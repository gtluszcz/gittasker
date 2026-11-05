---
title: Make a Graph card the root with Shift+click
version: 8
type: feature
status: to_do
updatedAt: 2026-11-05T18:25:49.694Z
createdAt: 2026-11-05T18:25:49.694Z
summary: >-
  Shift+click on a task card in the Graph makes that task the pane's root
  (a plain click still opens the task dialog), so the user can walk the
  graph from card to card without the root combobox.
areas: [web]
tags: [graph]
related: [h4ByUELIYc0AyrpNtAy2g, Qp1uxuDd7eIfVjAQmbcHJ]
blockedBy: []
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

- A back/forward history of roots, and any visible hint for the
  gesture beyond the docs.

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
