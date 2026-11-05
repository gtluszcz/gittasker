---
title: Zoom the Graph's canvas in and out
version: 8
type: feature
status: in_progress
updatedAt: 2026-11-05T17:24:06.070Z
createdAt: 2026-11-05T13:46:37.294Z
summary: >-
  The Graph's canvas zooms from 10% to 200%: a trackpad pinch or Ctrl/Cmd +
  wheel zooms around the pointer (the page's own zoom is untouched), and
  zoom out / level (menu: Fit, 100%) / zoom in controls sit before the eye
  in the controls row, folding into the level's menu in a narrow pane. The
  drawing is scaled as a whole, edges at least a screen pixel wide; the
  pan is now in graph units, and the zoom is per pane, copied on split,
  kept for a new root, never stored.
areas: [web]
tags: [graph]
related: [h4ByUELIYc0AyrpNtAy2g]
blockedBy: [0yGEIbgcWGX35JYwEUY0x]
pr: 46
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

The Graph's canvas zooms from 10% to 200%. Pinching on a trackpad, or
Ctrl/Cmd + mouse wheel, zooms around the pointer. Zoom controls in the
controls row (zoom out, the level with a Fit / 100% menu, zoom in) zoom
from the mouse or keyboard. The zoom is per pane, copied on split and
never stored, and a newly picked root keeps it.

### What was done

- **Scaling:** the drawing is laid out at 100% as before and scaled as
  a whole with a CSS `scale()` from its top left corner, inside a box of
  the scaled size, so the scroll range fits it. Nodes, edges, arrowheads
  and spacing scale together. The text stays sharp: no `will-change`,
  so Chrome redraws it at the new size (checked at 150% and 200%). The
  24px margin around the drawing stays 24 screen pixels.
- **Measuring nodes:** the node sizes now come from the resize
  observer's border boxes rather than `getBoundingClientRect`, since a
  transform scales the latter.
- **Pan in graph units:** the pan, still relative to the root's card,
  is now in the graph's units (pixels at 100%), so it means the same at
  every zoom. At 100% nothing changes. The root's start position is
  24 screen pixels below the top at any zoom.
- **Gestures:** a non-passive `wheel` listener on the canvas handles
  `ctrlKey`/`metaKey` wheel events (a trackpad pinch arrives as
  Ctrl + wheel in Chrome and Electron). It calls `preventDefault`, so
  the page doesn't zoom, and applies at most one zoom per animation
  frame, with `flushSync` so it's drawn in that frame. The point under
  the pointer stays put. Other wheel events scroll as before, and
  dragging the background still pans.
- **Controls:** in the controls row, between Links and the eye:
  - zoom out and zoom in (new `Minus` and `Plus` icons, hand-drawn),
    stepping through browser-like stops (10, 25, 33, 50, 67, 75, 90,
    100, 110, 125, 150, 175, 200%) around the view's middle, and
    disabled at the ends of the range;
  - the level ("54%", a fixed width so the row doesn't shift),
    a `DropdownMenu` with Fit and 100%; 100% is checked at 100%.

  Fit scales the whole graph to the pane with its margin (never above
  100%), centred, with its top at the margin. It's disabled when there's
  no graph; without one, the other actions just set the zoom. All
  controls are 22px tall (`CONTROL_SIZE`, `CONTROL_SQUARE`,
  `CONTROL_ICON`).
- **One line:** the Graph toolbar's fit gains a third step: after the
  Links button drops to its icon, the zoom controls fold into the
  level's menu, which then also has Zoom in and Zoom out.
- **Pure logic, tested:** the range, stops, wheel factor, zoom around a
  point, the start pan and fitting are in a new zoom module with tests
  (23), and the toolbar fit tests cover the new step.
- **Docs:** `AGENTS.md` has the zoom: gestures, controls, range,
  scaling, how the view keeps its place, per-pane state and the icons.

### Key findings

- **How the pointer's point holds:** in a scroller, it can stay under
  the pointer only along an axis where the drawing overflows the pane.
  A drawing narrower than the pane is centred, and the view can't
  scroll past the drawing's top or left. So zooming in from a fitted
  graph that's narrower than the pane drifts sideways until the drawing
  is wider than the pane, and zooming out at the very top drifts
  vertically. Elsewhere the point holds to within a few pixels (scroll
  positions round), measured with Ctrl + wheel and Cmd + wheel in
  headless Chrome.
- **Zoom state while zooming:** the zoom is kept in `GraphView`'s state
  while it changes and saved in the pane's state 200ms after the last
  change, like the pan. Panes aren't memoized, so saving each pinch
  frame in the pane state would re-render every pane, boards included,
  many times a second.
- With this repo's tasks, root "Zoom the Graph's canvas in and out"
  reaches 39 tasks with Related set to All and consecutive links off.
  Fitted in a 1280×800 window, that's 43%.

### Decisions

- **Placement:** the zoom controls go between the Links button and the
  eye, so the eye stays at the row's end (it "never moves", as before).
- **Edges at small zooms:** a line is never thinner than one screen
  pixel (its width is the larger of 1.5 and 1 / zoom, in graph units),
  so edges stay visible at 10%. Arrowheads scale like everything else.
- **Wheel speed:** each pixel of `deltaY` is a factor of e^0.01, and a
  mouse notch is capped at 25px (about 22% per notch). Lines and pages
  are converted to pixels.
- **Fit vs a stored pan:** Fit sets the pan to show the graph's middle
  and its top; it isn't kept as a mode, so the graph changing afterwards
  doesn't refit.
- **Before a root is picked:** zoom in, out and 100% still set the zoom,
  for the next graph; only Fit is disabled ("No graph to fit").
- **Before zooming:** a zoom starts from the pan shown on screen (read
  from the scroll position), not the stored one, which can be out of
  the scroll range after a resize. So the point zoomed around is the one
  the user sees.

### Screenshots

In `scratchpad/shots/` of the orchestrating session (`z1-*.png`), root
"Zoom the Graph's canvas in and out", Related All, consecutive off:
100% light/dark (01, 02), fitted at 43% dark/light (03, 04), zoomed in
to 150% light/dark (05, 06), split with the zoom copied (07), 10% dark
(10), two narrow panes with the zoom folded, light (11), the folded menu
(12) and dark (13).

### Follow-ups

- Optional: room around the drawing (or a free canvas) so the point
  under the pointer can stay put even where the drawing doesn't fill
  the pane.
