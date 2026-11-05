---
title: Choose which links the Graph follows and how deep
version: 8
type: feature
status: finished
updatedAt: 2026-11-05T16:57:51.436Z
createdAt: 2026-11-05T13:46:37.294Z
summary: >-
  Added a Links control to the Graph's controls row: per pane, which way
  links are followed (what each task lists, the tasks that list it, or
  both), how deep Blocked by and Related go (Off, 1, 2, 3, All) and a
  "Consecutive links of one kind" checkbox (a path from the root follows
  only the kind of its first link), with the redraw at once, a count of
  changed settings on the button and a Reset. The start: what each task
  lists, Blocked by All, Related 1, consecutive on.
areas: [web]
tags: [graph]
related: [h4ByUELIYc0AyrpNtAy2g, a1YddpI18kVoJnIweIRyO]
blockedBy: []
pr: 45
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

## Report

### Summary

PR #45, after two review rounds (below). Each Graph pane now has a
Links control between the root combobox and the eye. Its panel sets the
direction, each link kind's depth and "Consecutive links of one kind"
(review round 2, replacing round 1's strength rule); the graph redraws
at once. The start settings are what each task lists,
Blocked by All and Related 1 (the user's decision during the task). The
button shows how many settings differ from the start ("Links · 2"), and
in a very narrow pane it keeps only its icon.

### What was done

- **Links control:** a button (a new hand-drawn `Link` icon and
  "Links") that opens a popover panel (dialog "Links"). The panel has
  Direction ("What each task lists", "Tasks that list it", "Both ways")
  and Depth (Blocked by and Related, each Off / 1 / 2 / 3 / All), all
  shared `SegmentedControl`s. Each kind's row starts with a short line
  in its edge colour (red, gray), so the panel works as a legend. Reset
  goes back to the start and is disabled while the settings are the
  start (the board's Reset button, which got an optional `disabled`).
  When the panel opens, the focus goes to the checked direction. Escape
  or a press outside closes it, and the focus goes back to the button.
- **Button summary:** with changed settings it reads "Links · N"
  (accessible name "Links, N changed"). Its tooltip spells out the
  settings ("Links: What each task lists; Blocked by: All; Related:
  1").
- **Per pane:** the settings are part of the Graph pane's state
  (`links`), copied by a split and never stored. Changing one pane
  leaves the others alone (checked in the browser).
- **Choices to rules:** the panel keeps the choices
  (`GraphLinkSettings`), and a pure function turns them into the
  traversal's existing `GraphRules`. The traversal itself didn't need
  changes.
- **One line:** the Graph's controls row now fits like the board's: a
  pure, tested fit function picks a step from widths measured in a
  hidden copy of the controls. The combobox shrinks first, down to
  128px; past that the Links button shows only its icon and count. I
  moved the measuring code (hidden copy, ResizeObserver with
  `flushSync`) out of the board toolbar into a shared module, so both
  rows use it and the zoom task (WCado3gcz3YJL1IsvCyKs) can add its
  controls by adding their widths and, if they compact, a step.
- **Edge colours** are defined once, with the kind names, and used by
  both the canvas and the panel's legend.
- **Tests:**
  - Turning choices into rules.
  - A brute-force check that every combination of direction and depths
    (75 of them, from three roots in a fixture with chains, a cycle and
    a related chain) gives the layers the rules describe.
  - Both kinds off leaves just the root.
  - The definition's "Tasks that list it" example.
  - The changed-settings count (0 only at the start) and the tooltip
    text.
  - The fit steps.
  - The traversal tests now pass full-depth rules explicitly, plus one
    test for the new defaults.
- AGENTS.md: the Links control, the start values and the user's
  decision about them, the per-pane `links`, the row's compacting and
  the shared measuring.

### Screenshots

In the session's scratchpad (not committed), this repo's tasks, 1280×800:

- Start settings, root "Zoom the Graph's canvas in and out": 4 tasks.
  Light `l-01-start-light.png`, dark `l-02-start-dark.png`.
- Panel open at the start (Reset disabled): `l-03-panel-light.png`,
  `l-04-panel-dark.png`.
- Related All, for comparison: 39 tasks, "Links · 1". With the panel
  open `l-05-related-all-panel-dark.png`, without it
  `l-06-related-all-light.png`.
- Related Off: 2 tasks, `l-07-related-off-light.png`.
- "Tasks that list it" from "Add a Graph view of how tasks relate": 3
  tasks, arrows still pointing at the listed task.
  `l-08-listing-light.png`, `l-09-listing-dark.png`.
- "Both ways", 7 tasks: `l-10-both-dark.png`.
- Split, where the copy keeps the settings and Reset in one pane leaves
  the other at "Links · 3": `l-11-split-light.png`.
- Narrow panes: four panes of about 320px, the button whole,
  `l-12-narrow-panes-light.png`. About 225px in a 900px window, icon
  only (the link icon and "· 3"), `l-13-narrowest-icon-light.png`, and its panel
  `l-14-narrowest-panel-light.png`.

### Key findings

- With the new start, a typical root in this repo shows a handful of
  tasks rather than about 16. Related All reaches 39 tasks from the zoom
  task.

### Decisions

- **User's decision (during the task, relayed by the orchestrator):**
  "the default for a task should be related 1 level deep, blocked
  'All'". So the start, and the traversal's default rules, are: what
  each task lists, Blocked by All, Related 1. This overrides the
  definition's start (All for both). The button's count and Reset
  compare against this start.
- The button shows a count of changed settings ("Links · 2"; four settings since review round 1), like the
  Filter button's "Filter · 2", rather than a dot. In icon form it keeps
  the count.
- Direction is a segmented control rather than a menu, so all three
  ways are visible and one click applies. The panel stacks Direction
  above Depth, about 330px wide.
- The legend is a short coloured line per kind, not a dot, because it
  stands for an edge.
- Reset is always in the panel and disabled at the start, so the panel
  doesn't change size as you change settings.
- The pane state holds the panel's choices, not numbers, so it can't
  hold a depth the panel can't show.
- The combobox keeps at least 128px before the Links button drops its
  name, so at the 288px pane minimum the button is still whole.

### Review round 1 (replaced by round 2)

The rule below was rejected by the user in review round 2 and removed;
it's kept here as history.

The user's words: "I think blocked is a stronger relationship than
related; if a chain goes through a stronger relationship I don't want to
see the weaker one then." They proposed a checkbox "Show only
monotonically equal or stronger relationships", and decided (asked with
concrete cases):

1. Blocked by is stronger than Related. The order is fixed for now, and
   the panel lists the kinds strongest first. The order is data (a
   list), so reordering or more kinds can come later.
2. "No weaker after stronger": along a path from the root, each link is
   as strong as the one before it or stronger. Root, blocked by X, X
   related to Y hides Y. Root, related to B, B blocked by C still shows
   C.
3. The control is a checkbox in the Links panel.
4. It's on in a new Graph pane: part of the start, so it counts in the
   button's count and Reset turns it back on. Off is the behaviour
   from before.

What was done:

- **Strength order:** `LINK_STRENGTH` is a list of the kinds, strongest
  first (Blocked by, Related). The panel's depth rows and the tooltip
  follow it.
- **The rule:** a new traversal rule, `noWeakerAfterStronger`.
  - The traversal visits pairs of a task and the weakest kind its path
    may still follow, breadth first, each pair once by its shortest
    path. Each task is still shown once, in its shallowest layer.
  - A task reached both through a Blocked by link and, further on,
    through Related links only still has its Related links followed,
    as the coordinator asked. Their depth counts from the longer path:
    root, blocked by T, and root, related to R, R related to T, T
    related to U puts U 3 steps from the root, while T shows in layer
    1.
  - Off, it gives exactly the old graph.
- **Panel:**
  - The checkbox "Only equal or stronger links along a path" sits
    under Depth, on at the start.
  - A hint below it, generated from the order, wraps to the panel's
    width rather than widening it: "Blocked by is stronger than
    Related: after a Blocked by link, a path doesn't go on through
    weaker ones."
  - The button's count now covers four settings, and its tooltip ends
    with the rule.
- **Tests:**
  - The user's two cases.
  - The user's depth example (Blocked by 1, Related 1; A related to B,
    B blocked by C gives A and B only, with the rule on or off).
  - The multi-path case, with and without the related-only path.
  - A link the rule skips isn't drawn even though both of its tasks are
    shown.
  - The rule in "Tasks that list it" and "Both ways".
  - The strength order.
  - The brute-force check now enumerates every walk from the root (up
    to 9 links) under the rules, for all 150 combinations of the panel's
    settings (75 with the rule on, 75 off), and compares both the
    layers and the edges.
- AGENTS.md: a Strength passage with the user's words and the rule, and
  the panel and start values updated.

Decisions:

- **Skipped links aren't drawn**, even between shown tasks (the
  coordinator's default), so the picture matches the rule. In this
  repo, with Related 2 from the zoom task, the rule removes the gray
  edges from "Choose which links the Graph follows" (reached by a
  Blocked by link) to its related tasks. Those tasks stay, because a
  Related-only path through "Add a Graph view…" reaches them.
- **Depth along the path:** a link of a kind is followed only as one
  of the first `depth` steps of the path that takes it. With the rule
  off this is the same as before.
- **Wording:** "Only equal or stronger links along a path", with the
  hint giving the order. Off, the tooltip says "Any links along a
  path".
- The rule applies to all three directions.

Screenshots (`l2-`, same folder as before, this repo's graph from the
zoom task WCado3gcz3YJL1IsvCyKs):

- `l2-01-start-light.png`: the start, rule on (4 tasks).
- `l2-02-panel-light.png`, `l2-03-panel-dark.png`: the panel with the
  checkbox and hint.
- `l2-04-related-all-rule-on-light.png` and
  `l2-05-related-all-rule-off-light.png`: Related All, rule on and off.
  Both have 39 tasks here, since Related-only paths reach them all;
  rule on draws fewer edges.
- `l2-06-rule-off-panel-light.png`: the start with the rule off
  ("Links · 1").
- The blocker with related tasks ("Choose which links the Graph follows
  and how deep", blocking the zoom task), Related 2:
  - Rule on, its related edges gone: `l2-07-related-2-rule-on-light.png`
    and `l2-10-related-2-rule-on-dark.png`.
  - Rule off, they're drawn: `l2-08-related-2-rule-off-light.png` and
    `l2-09-related-2-rule-off-dark.png`.

### Review round 2

The user rejected round 1's strength rule: "lets do consecutive
checkbox instead, each next link needs to be the same type as the first
one from root when its checked". This overrides round 1.

User's decisions (from the user, relayed by the orchestrator):

- **Consecutive links:** when checked, a path from the root follows
  only the kind of its first link. A path that starts with Blocked by
  follows only Blocked by links, and one that starts with Related only
  Related links. Mixed chains are never followed, in either order:
  - root, related to B, B blocked by C doesn't show C;
  - root, blocked by X, X related to Y doesn't show Y.
- Unchecked, the graph is as it was before any rule: every kind from
  every task, within the depths.
- Depths per kind still apply, counted from the root.
- Default: checked. This was the orchestrator's call, in line with the
  user's earlier "on" for the rule it replaces. The button's count and
  Reset include it.

What was done:

- **Removed:** the strength order (`LINK_STRENGTH`, its docs and the
  panel's hint), since nothing else needed it. The kinds' fixed order
  still decides that a task in both lists of another is one Blocked by
  edge.
- **Rule:** `consecutive` replaces `noWeakerAfterStronger` in the rules
  and in the pane's settings.
- **Traversal:** it visits pairs of a task and what its path may still
  follow. The root may follow any kind; every other task follows
  exactly one kind (with the box on), or any (off). Each pair is
  visited once, by its shortest path, breadth first.
  - A task reached by both a Blocked by path and a Related path goes on
    along each, from each one's own length.
  - Each task is still shown once, in its shallowest layer.
  - Links the rule doesn't follow aren't drawn.
- **Panel:** the checkbox "Consecutive links of one kind", with the
  hint "A path from the root follows only the kind of its first link."
  The tooltip ends with "Consecutive links of one kind", or "Links of
  any kind along a path" when off.
- **Tests:**
  - The user's two cases.
  - The user's earlier depth example, with the box on and off.
  - The root following both kinds.
  - The multi-path case: T blocked by the root, and reached again by
    Related links through R, goes on along both kinds. Its Related
    links count from the longer path, so with Related 2 they stop.
  - Skipped links aren't drawn.
  - The rule in "Tasks that list it" and "Both ways".
  - The brute-force check now enumerates walks that keep to their
    first link's kind, for all 150 combinations, comparing layers and
    edges.
- AGENTS.md: a Consecutive links passage with the user's words, in
  place of the Strength passage.

Decisions:

- Label "Consecutive links of one kind" and hint "A path from the root
  follows only the kind of its first link." (as the orchestrator
  suggested).
- Skipped links aren't drawn, even between shown tasks, as before.

Screenshots (`l3-`, same folder, from the zoom task
WCado3gcz3YJL1IsvCyKs):

- **Box on (the start), 3 tasks:** "Add a Graph view…" is reached by a
  Related link, so its blocker "Keep a narrow pane's board controls on
  one line" isn't shown. `l3-01-on-light.png`, `l3-02-on-dark.png`.
- **Box off, 4 tasks, that blocker shown ("Links · 1"):**
  `l3-05-off-dark.png`, `l3-06-off-light.png`.
- **Panel:** on `l3-03-panel-on-dark.png` and
  `l3-08-panel-on-light.png`; off `l3-04-panel-off-dark.png` and
  `l3-07-panel-off-light.png`.
- **Related All, for comparison:** on `l3-09-related-all-on-light.png`,
  off `l3-10-related-all-off-light.png`. Both show 39 tasks here; on
  draws fewer edges.

### Follow-ups

- None needed. The zoom task can add its controls to the Graph's fit
  function and the measured copy.
