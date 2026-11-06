---
title: Fix Graph blockers placed above the tasks they block
version: 8
type: fix
status: finished
updatedAt: 2026-11-06T09:38:07.236Z
createdAt: 2026-11-06T09:23:30.284Z
summary: >-
  Outside a cycle, a blocker in the Graph is now always in a row below every
  shown task it blocks, for every Links setting: after the shortest-path
  traversal, which still decides what's shown, a new step moves only the
  tasks that break the rule, away from the root. related links force no row
  and lose to blockedBy; a cycle keeps its rows, leaving out only the links
  that close it.
areas: [web]
tags: [graph]
related: [Qp1uxuDd7eIfVjAQmbcHJ, JFPPxuf4jwyVcbk8hF0Mt, h4ByUELIYc0AyrpNtAy2g]
blockedBy: []
pr: 56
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

## Report

### Summary

Fixed. Outside a cycle, a blocker is now always in a row below every shown
task it blocks, for every Links setting. The traversal still decides what's
shown exactly as before; a new step after it only changes rows. With the
four tasks from the definition the rows are Root, Other, Build, Support.

### What was done

- Split the traversal in two: the shortest-path walk (unchanged, now
  `reachGraph`), which decides tasks, links and first rows, and `settleRows`,
  which moves only the tasks that break the rule. `traverseGraph` runs both,
  so nothing that uses it changed.
- `settleRows` works on the `blockedBy` edges actually drawn. It splits the
  tasks into those above and below the root, then moves each away from the
  root only as far as the rule needs, so rows that already keep it stay.
- Tests: every example from the definition, the sides with Both ways, cycles,
  a task listing itself, placeholders, a link that isn't drawn; and a check of
  the rows themselves for all 300 Links settings and every root, on the
  report's graph and on random graphs with shared blockers and with cycles.
  It also checks that only rows change, that rows already keeping the rule
  stay, that nothing but the root is in its row with Keep each path's
  direction, and that the sides hold. The brute force over walks now checks
  `reachGraph`, and that `traverseGraph` shows the same tasks and links.
- Two existing tests stated the old rows: a shared dependency now sits below
  its deepest dependent, and U in the ties test moves above its blocker P.
  Their shortest-path rows are still checked through `reachGraph`.
- AGENTS.md: replaced the claim that the lister is always above the listed
  task with a Blockers' rows section stating the rule and its exceptions, and
  corrected Arrowheads.

### Key findings

- The rule is never impossible outside a cycle. Blocking links with no cycle
  are a partial order, so the root's blockers and the tasks it blocks can't
  overlap, and every other task can go on either side. Rows can skip a number,
  which is harmless: the layout numbers rows by the distinct layers.
- With Keep each path's direction, a drawn blocking link lies on one side of
  the root (its tasks reached going down, or going up), so blocking links alone
  never mix the sides. With Consecutive links on, the sides hold strictly on
  any graph without cycles; the tests check that.
- The one case where a task leaves the side paths reached it on: Consecutive
  links off, a depth that cuts a chain short, and a `related` link. For
  example root related to A, A blocked by B, B by C, C by the root, Blocked by
  2, Related 1: A is reached only down its `related` link, but the root blocks
  it through the chain, so it's above the root. That's the definition's
  "`blockedBy` wins", not a conflict with the blocker rule.
- A consequence of the same default: with "What each task lists", a task that
  the root lists in `related` and that lists the root in `blockedBy` goes
  above the root, so a graph can have a row above the root in that direction.
  Where the view starts follows from the graph as before (rows above the
  root: the root is centred); that code wasn't touched.
- Real data (the fishkey project, read only; 102 tasks): from "Link the App
  Store page from the landing page", blocking links only, 45 tasks and 60
  links, wrong-way links went from 10 to 0, and rows from 11 to 14. "Build the
  support page" is in row 11, "Set up a support email on fishkey.app" in row
  13. With every combination of Direction, Related (off, 1, All), Consecutive
  links and Keep each path's direction from that root, 0 links go the wrong
  way, and also from every root in every direction with blocking links only.
  Those 1,916 routes are all horizontal and vertical, and none passes through
  a card. Traversing the largest graph (78 tasks, 160 links) takes under a
  millisecond.
- A one-off run on about 200 random graphs, cycles included, also passed.

### Decisions

- Cycles: links are added to the rule one at a time, links already going down
  first, and a link is left out only if it would close a cycle. So every link
  on no cycle follows the rule, a cycle keeps the rows it has (in every
  direction, a cycle through the root included), and only the links that must
  go are left out, rather than a whole cycle.
- When a task on the down side is blocked by a task above the root and nothing
  fixes the side, the blocker moves down to it, not the blocked task up: it
  matches "a blocker is below". A task only up paths reached is the exception,
  and pulls the blocked task up.
- The new step lives in its own module, not in the traversal, so the
  shortest-path rule stays testable on its own.
- Checked through the layout's output and tests, not in the running app: no
  drawing code changed, and the layout already handles a link spanning rows.

### Follow-ups

- A `related` task hanging off a moved blocker stays where its path put it, so
  its line can run upward across rows. That's what the definition asks for; if
  it looks odd on real graphs, it would be a new decision.
