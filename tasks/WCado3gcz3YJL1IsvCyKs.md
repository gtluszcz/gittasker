---
title: Zoom the Graph's canvas in and out
version: 8
type: feature
status: in_progress
updatedAt: 2026-11-05T17:06:28.878Z
createdAt: 2026-11-05T13:46:37.294Z
summary: >-
  The Graph's canvas zooms in and out: pinch on a trackpad or Ctrl/Cmd +
  wheel zooms around the pointer, and zoom controls in the Graph's
  controls row (out, the zoom level, in, fit) set it from the mouse or
  keyboard. The zoom is per pane, copied on split, never stored.
areas: [web]
tags: [graph]
related: [h4ByUELIYc0AyrpNtAy2g]
blockedBy: [0yGEIbgcWGX35JYwEUY0x]
---

## Definition

### Goal

Let the user see a whole graph at once, or a part of it up close: big
graphs (this repo's reach about 35 tasks) don't fit in a pane at full
size, and today the canvas only pans.

### Context

- The Graph view (h4ByUELIYc0AyrpNtAy2g) shows a root task and the tasks
  it links to on a canvas that pans by scrolling or by dragging the
  background. Nodes are the board's task cards at full size; edges are
  red (`blockedBy`) and gray (`related`) lines with rounded corners. The
  view keeps its position relative to the root as the graph changes or
  the pane is resized.
- Its controls row is one 22px line at every pane width: the root
  combobox (shrinking first), the Links control
  (0yGEIbgcWGX35JYwEUY0x, done before this task) and the eye button.
- This app runs in Electron, where Cmd/Ctrl + plus and minus zoom the
  whole page; the canvas's own zoom must not fight that.

### User's decisions

- "Zooming the canvas in and out", after the link settings.

### Behaviour

- **Gestures:** pinching on a trackpad, or Ctrl (Cmd on macOS) with the
  mouse wheel, zooms the canvas around the pointer: the point under the
  pointer stays put. Plain scrolling still pans, and dragging the
  background still pans.
- **Controls** in the Graph's controls row (my default: zoom out, the
  zoom level as a percentage, zoom in; a click on the percentage offers
  "Fit" and "100%"). Fit scales the whole graph to fit the pane (never
  above 100%); 100% is today's size. The buttons zoom in steps around
  the view's centre.
- **Range:** about 10% to 200% (my default), so the largest graphs fit.
  Everything scales together: nodes, edges, arrowheads, spacing; text
  stays sharp.
- **Nodes keep working** at any zoom: a click opens the task dialog, and
  the cursor shows the background can still be grabbed.
- **Keeping its place:** the zoom keeps the view where it is, as the pan
  does today: the graph changing, the pane being resized or a setting
  changing doesn't jump the view. Picking a new root keeps the zoom and
  brings the root into view (my default).
- **Per pane:** each Graph pane has its own zoom, copied when it's
  split, never stored. A new Graph pane starts at 100%.
- **One line:** the controls row stays one 22px line at every pane
  width, following the compacting rules for controls rows (my default:
  at the narrowest, the zoom controls fold into one button with a
  menu).
- **No clash with the page's zoom:** the browser or Electron page zoom
  shortcuts keep working on the whole page; the canvas only zooms from
  its gestures and controls (my default).

### Out of scope

- A minimap, keyboard shortcuts for the canvas's zoom, and remembering
  the zoom across reloads.

### Docs

- `AGENTS.md`: zoom gestures, controls, range, how the view keeps its
  place, and per-pane state.

### Done when

- Pinch and Ctrl/Cmd + wheel zoom around the pointer, the controls zoom
  in, out, to 100% and to fit, and plain scrolling and dragging still
  pan, in every Graph pane on its own.
- Node clicks and the task dialog work at any zoom.
- New logic (zoom around a point, fitting, the range and steps) comes
  with tests.
- The report has screenshots of this repo's graph fitted, at 100% and
  zoomed in, in light and dark, plus a narrow pane.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

In progress: the zoom's pure logic, the canvas's scaling, the controls.
