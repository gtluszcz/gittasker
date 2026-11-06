---
title: Leave cancelled tasks out of the Graph
version: 8
type: feature
status: in_progress
updatedAt: 2026-11-06T09:59:56.687Z
createdAt: 2026-11-06T09:47:50.370Z
summary: >-
  The Graph shows cancelled tasks like any other, though they're no longer
  part of the work. They should not appear in it at all: no card, no links
  to them, and nothing followed through them.
areas: [web]
tags: [graph]
related: [h4ByUELIYc0AyrpNtAy2g, 3gtcc1mAk0CMcBJRE05X8, Q7fpNKsloPPLAf91IQPz5, MmOobcojLFgdm86ZJwGwv]
blockedBy: []
---

## Definition

### Goal

The Graph is about how the work relates. A cancelled task won't be done, so
it only adds clutter there and shouldn't be shown.

### Context

- Today the Graph treats a cancelled task like any other: it has a card,
  links to it are drawn and followed, and the root combobox lists it.
- A cancelled task can still be listed in other tasks' `blockedBy` and
  `related`, and it often is in `related`, since its replacement points at
  it.

### User's decisions

- "Cancelled tasks should not be displayed in the graph at all."

### Behaviour

- A cancelled task never appears in a Graph pane: no card, and no line to or
  from it, in any Links setting.
- It isn't a placeholder either: a task listing a cancelled one simply shows
  no link there, unlike an id with no task or an unreadable file, which keep
  their dashed placeholder.
- The Graph doesn't follow links through a cancelled task (my default), so a
  task reached only through one isn't shown. Links are read as if the
  cancelled task weren't there.
- The root combobox doesn't list cancelled tasks.
- If the pane's root is cancelled, or gets cancelled while it's shown, the
  pane shows an empty state saying so, like a root that's gone (my default).
  Its id is kept, so it comes back if the task is reopened. Back and Forward
  work as they do for a gone root.
- It's live: a task that becomes cancelled leaves the graph at once, and one
  that stops being cancelled comes back.
- Unchanged: the Board and its filters still show cancelled tasks, and the
  task dialog still lists a cancelled blocker or related task, so it stays
  visible that a task is waiting on one.

### Out of scope

- A control to show cancelled tasks in the Graph again.
- Warning that a task is blocked by a cancelled one.

### Docs

- AGENTS.md's Graph section (Traversal and the root combobox).

### Done when

- No cancelled task or link to one appears in a Graph pane, in any Links
  setting and from any root, and none gets a placeholder.
- A task reached only through a cancelled one isn't shown.
- The combobox doesn't offer cancelled tasks, and a cancelled root shows the
  empty state.
- The Board and the task dialog behave as before.
- The new logic has tests; `yarn lint` and `yarn test` pass.

## Report

### Summary

A Graph pane no longer shows cancelled tasks, in any Links setting and from
any root. Links are read as if the cancelled task weren't there, and a
cancelled root shows its own empty state. The Board and the task dialog are
unchanged.

### What was done

- The traversal leaves a cancelled task out at the one point every link goes
  through, in either direction, before drawing an edge or placing a node. So
  there's no card, no line, no placeholder and nothing followed through it,
  and a cycle through one isn't a cycle in the graph. A cancelled root gives
  no graph.
- The lookup still holds cancelled tasks. Dropping them from it would have
  turned their ids into "No task with this id" placeholders.
- The root combobox's matching drops cancelled tasks, typed or not. Its "no
  match" line now adds "(cancelled tasks aren't listed)", since without that
  it would be untrue for a title that does exist.
- A cancelled root shows "The task was cancelled" with "The graph doesn't show
  cancelled tasks. Pick another task above." instead of the gone root's text.
- AGENTS.md: a "Cancelled tasks" part under Traversal, plus the combobox, the
  empty states and History.

### Testing

- Unit tests for each behaviour in the definition, and the brute force over
  every Links setting now runs on a fixture with a cancelled task that lists
  and is listed, reaching a task and an id nothing else reaches. The fixture's
  other tests didn't need changing.
- Random graphs: the rows rule holds with about a third of the tasks
  cancelled, and each graph equals the same graph with those tasks deleted and
  their ids removed from every list, for every Links setting and root, cycles
  included.
- Removing the traversal's check made 11 tests fail, so they do cover it.
- Real app (browser build, scratch server and data folder, headless Chrome), on
  a scratch project: combobox, cards, the placeholder of a missing id kept,
  the dialog still listing the cancelled blocker, the Board still showing it,
  a shown task and the root cancelled and reopened by editing the file, and
  Back and Forward to a cancelled root. All as defined.
- Real data, read only: fishkey's 102 tasks with 2 cancelled. Neither appears
  as a card or an id from the tasks that list them, and the combobox doesn't
  offer them; the Board still does.

### Decisions

- While a cancelled task is the root, the combobox's box still shows its title
  and its X, though the list doesn't offer it. A gone root's box is empty
  because there's no title to show; here the title says which task the empty
  state is about and lets the root be cleared.
- Back and Forward name a cancelled root by its title, not its id: the title
  is known, and the id is only the fallback for a task that's gone.
- A task dialog open in a Graph pane stays open if its task gets cancelled, as
  it would have: the definition leaves the dialog as it was.
