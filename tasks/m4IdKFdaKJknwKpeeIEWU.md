---
title: Highlight a Graph edge's two cards on hover
version: 8
type: feature
status: in_progress
updatedAt: 2026-11-05T18:29:26.784Z
createdAt: 2026-11-05T18:27:01.618Z
summary: >-
  Hovering over an edge in the Graph dims every card that isn't at either
  end of it and hides every other line, so it's clear which two tasks a
  line connects, even where lines run long ways round and alongside each
  other.
areas: [web]
tags: [graph]
related: [h4ByUELIYc0AyrpNtAy2g, 6FtRjJ4PpIVDvt1n2VpP7]
blockedBy: []
---

## Definition

### Goal

Make the Graph's edges easy to follow: in a busy graph, lines run in
channels between rows, around the sides and alongside each other, and
it's hard to tell which two cards a line joins. Hovering over a line
should answer that at once.

### Context

- The Graph view (h4ByUELIYc0AyrpNtAy2g) draws tasks as the board's
  cards and each link between two shown tasks as an orthogonal line
  with rounded corners: `blockedBy` red with an arrowhead at the blocked
  task, `related` gray with none. Lines are thin (1.5px at 100%, at
  least one screen pixel at any zoom), and the canvas zooms (10%–200%)
  and pans by scrolling or by dragging its background.
- Task 6FtRjJ4PpIVDvt1n2VpP7 (Shift+click a card to make it the root) is
  being built at the same time and also touches the Graph's canvas.

### User's decisions

- "When hovering over a connection line, I want to dim all other cards
  that are not using this connection."
- "Hide other lines as well."

### Behaviour

- **Hover a line:** while the pointer is over an edge, every card that
  isn't at one of its two ends is dimmed (my default: faded to about a
  third of its opacity), and the two cards it connects stay as they
  are. Placeholder nodes count as cards.
- **The other lines are hidden** (the user's decision), so the hovered
  line is the only one shown and can be followed along its whole
  route.
- **Easy to hit:** a line reacts to the pointer within a few pixels of
  it (my default: about 8px wide at any zoom), not only on its 1.5px
  stroke. Where hit areas overlap, the line nearest the pointer, or the
  one drawn on top, wins.
- **Leaving the line** brings everything back. The change is quick
  (my default: a short fade, around 100ms), never laggy.
- **Nothing else changes:** hovering a line doesn't change the cursor
  much (the background's grab cursor may stay), a click on a line does
  nothing new, dragging the background still pans (no dimming while
  dragging), and cards keep their clicks. Every pane on its own.

### Out of scope

- Highlighting on hovering a card (its own links), keyboard or screen
  reader access to edges, and clicking a line.

### Docs

- `AGENTS.md`: hovering an edge dims the cards not at its ends and
  hides the other lines.

### Done when

- Hovering an edge dims every card not at its ends and hides the other
  lines, at every zoom, and leaving it restores them; panning and card
  clicks work as before.
- New logic (e.g. which cards and edges stay lit for a hovered edge)
  comes with tests.
- The report has screenshots of this repo's graph with a line hovered,
  in light and dark.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

In progress: adding edge hover to the Graph's canvas.
