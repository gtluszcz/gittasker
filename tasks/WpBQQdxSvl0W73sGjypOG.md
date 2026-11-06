---
title: Leave cancelled tasks out of the Graph
version: 8
type: feature
status: in_progress
updatedAt: 2026-11-06T09:52:52.041Z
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
