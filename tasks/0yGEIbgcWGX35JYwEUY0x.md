---
title: Choose which links the Graph follows and how deep
version: 8
type: feature
status: to_do
updatedAt: 2026-11-05T13:46:37.294Z
createdAt: 2026-11-05T13:46:37.294Z
summary: >-
  A Links control in the Graph's controls row sets, per pane, which way
  links are followed (what each task lists, the tasks that list it, or
  both) and how deep blockedBy and related are each followed (off, a
  number of steps, or all the way). The graph redraws at once; the start
  is today's behaviour (what each task lists, full depth for both).
areas: [web]
tags: [graph]
related: [h4ByUELIYc0AyrpNtAy2g, a1YddpI18kVoJnIweIRyO]
blockedBy: []
---

## Definition

### Goal

Let the user shape the Graph: follow links the other way (which tasks
depend on this one), both ways, or only some kinds of link to some
depth, so a busy graph can be narrowed to what matters, e.g. only the
blocking chain.

### Context

- The Graph view (h4ByUELIYc0AyrpNtAy2g) shows a picked root task at the
  top of a pannable canvas and, below it layer by layer, the tasks it
  links to: `blockedBy` edges red, `related` edges gray, each task once.
  Its controls row has the root combobox (taking the free space and
  shrinking first) and the eye button at the right end, and stays on one
  22px line at every pane width.
- Today the Graph always follows what each shown task lists itself, both
  kinds of link, all the way down. In this repo that gives about 16 tasks
  from a typical root (35 at most), many joined by `related` edges that
  run back up around the sides; following links both ways reaches nearly
  every task.
- When the Graph was planned, the user decided these rules would later
  become settings in its controls row. The traversal already takes them
  as a parameter: a direction (`listed`, `listing`, `both`) and a depth
  per link kind (0 is off, all the way is unlimited).

### User's decisions

- "Link settings": the user wants them, as settings in the Graph's
  controls row ("both of those answers will become configurable in the
  future through view controls": which links to follow, and how deep).

### Behaviour

- **One Links control** in the Graph's controls row, between the
  combobox and the eye (my default), opening a panel with:
  - **Direction:** "What each task lists" (start), "Tasks that list it"
    and "Both ways". With "Tasks that list it", root C blocked by B shows
    nothing below unless other tasks list C; root A shows B, then C.
  - **Depth, per link kind:** Blocked by and Related, each Off, 1, 2, 3
    or All (start: All for both). Depth counts steps from the root, so
    Related 1 shows only the root's own related tasks, while Blocked by
    All still follows every blocking chain.
  - Each kind's row shows its edge colour (red, gray), so the panel
    doubles as a legend (my default).
- **Edge direction stays the same:** whichever way a link was followed,
  its arrow points at the task that's listed, so "X is blocked by Y"
  always reads the same way.
- **The control's button** says when the settings differ from the start
  (my default: a dot or a short summary like "Links · 2"), so a narrowed
  graph isn't mistaken for the whole picture. The panel has a way back
  to the start settings.
- **Immediate:** the graph redraws as soon as a setting changes, keeping
  the root in view. Turning both kinds off leaves just the root.
- **Per pane:** each Graph pane has its own settings, copied when it's
  split, never stored, like every pane setting.
- **One line:** the controls row stays one 22px line at every pane
  width, following the compacting rules for controls rows (the combobox
  still shrinks first; at the narrowest the Links button may shrink to
  an icon).
- Keyboard and screen readers: the panel follows the patterns of the
  app's other dropdowns and popovers.

### Out of scope

- Filtering nodes by status, type or tag (filters in the Graph).
- Zooming the canvas (its own task, WCado3gcz3YJL1IsvCyKs).
- Calmer routing of edges that point back up.

### Docs

- `AGENTS.md`: the Links control, its options and start values, and
  that the defaults are no longer the only rules in use.

### Done when

- Every combination of direction and depths gives the graph the
  traversal rules describe, the button shows when the settings differ
  from the start, and the settings are per pane and copied on split.
- New logic (e.g. turning the panel's choices into the traversal's
  rules, the button's summary) comes with tests.
- The report has screenshots of this repo's graph with the start
  settings, with Related off, with "Tasks that list it", and with the
  panel open, in light and dark, plus a narrow pane.
- `yarn lint` and `yarn test` pass.
