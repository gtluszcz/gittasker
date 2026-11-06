---
title: Fix Graph blockers placed above the tasks they block
version: 8
type: fix
status: to_do
updatedAt: 2026-11-06T09:24:33.759Z
createdAt: 2026-11-06T09:23:30.284Z
summary: >-
  A blocker reached by a short path can sit above a task it blocks that was
  reached by a longer one, so its blockedBy line runs down the canvas and
  around the rows. Every blocker must be in a row below every shown task it
  blocks, so blockedBy arrows always go upward, from blocker to blocked.
areas: [web]
tags: [graph]
related: [Qp1uxuDd7eIfVjAQmbcHJ, JFPPxuf4jwyVcbk8hF0Mt, h4ByUELIYc0AyrpNtAy2g]
blockedBy: []
---

## Definition

### Goal

In the Graph, a `blockedBy` arrow must always go upward, from the blocker
below to the task it blocks above. That's the rule agreed in
Qp1uxuDd7eIfVjAQmbcHJ and JFPPxuf4jwyVcbk8hF0Mt, and today it doesn't hold
when a blocker is shared.

### Context

- The user's report: in a large graph, "Set up a support email" is in the
  middle row, and "Build the support page", which it blocks, is a row
  lower. The line leaves the blocker's bottom, runs around the outside of
  the rows, and comes up into the blocked task's bottom. "The arrow from
  middle node goes to the node that is positioned lower, but we agreed
  that block arrows always go upwards."
- Reproduced with four tasks: Root is blocked by Support and Other, Other
  by Build, and Build by Support. Today Support and Other are in row 1 and
  Build in row 2, so Support is above Build, which it blocks.
- It's common on a real project: in the user's fishkey project, from the
  root "Link the App Store page from the landing page" with blocking
  links only (45 tasks, 11 rows, 60 links), 10 links go the wrong way, 1
  of them inside one row and some across 6 rows. For example "Create the
  Fishkey Pro subscriptions in App Store Connect" is in row 9 and its
  blocker "Sign the Paid Apps Agreement" in row 3. That project has no
  cycles. Worked out by hand from its task files, by shortest paths.
- Why it happens: each task is placed by its shortest path from the root,
  and Support is one step from Root. A link to a task already shown is
  drawn wherever that task is, so nothing keeps it below its other lister.
- Two tasks in one row have the same problem: a `blockedBy` link between
  them doesn't go upward either.
- The arrowhead itself is right: it's always on the blocked task's bottom,
  pointing up. The existing test only checks that, which is why it passes
  and why the docs' claim that the lister is always above the listed task
  went unnoticed.

### User's decisions

- "Block arrows always go upwards": the blocker is below the task it
  blocks.

### Behaviour

- A blocker is always in a row below every shown task that lists it in
  `blockedBy`, in every Links setting. So in the example above: Root, then
  Other, then Build, then Support, with Support's link from Root running
  down past the rows between them.
- This holds for tasks in one row too: a `blockedBy` link is never drawn
  between two tasks of the same row.
- The root stays in its row, and with Keep each path's direction, nothing
  but the root is in the root's row and the two sides don't mix.
- Which tasks are shown doesn't change: depths, Consecutive links, Keep
  each path's direction and Direction choose the same tasks and links as
  today, and depth still counts steps from the root. Only rows change, and
  a graph can get taller.
- `related` links have no direction, so they don't force a row. Where a
  `related` link and a `blockedBy` link disagree, `blockedBy` wins (my
  default). Tasks with no shared blockers stay in the rows they have today.
- Tasks blocking each other in a cycle can't all follow the rule. The graph
  still draws, every other link follows the rule as far as the cycle
  allows, and a task listing itself stays as it is (my default).
- Placeholders for missing or unreadable tasks follow the same rule.
- Unchanged: which line is kept for two tasks related both ways, the
  arrowheads, colours, hover, and where a new root's view starts.

### Out of scope

- A layout that avoids the long lines a tall graph can need.

### Docs

- AGENTS.md's Placement and Arrowheads text, which says the lister is
  always above the listed task, states the rule and its exception for
  cycles accurately.

### Done when

- With the four tasks above, the rows are Root, Other, Build, Support, from
  the top.
- For every Links setting and root, on graphs with shared blockers, every
  `blockedBy` link outside a cycle runs from a task to one in a lower row.
  A test checks the rows themselves, not only the arrowhead.
- A cycle, and a task listing itself, still draw.
- `yarn lint` and `yarn test` pass.
