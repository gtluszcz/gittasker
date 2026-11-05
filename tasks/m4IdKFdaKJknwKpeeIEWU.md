---
title: Highlight a Graph edge's or card's links on hover
version: 8
type: feature
status: finished
updatedAt: 2026-11-05T18:51:50.736Z
createdAt: 2026-11-05T18:27:01.618Z
summary: >-
  Hovering in the Graph dims everything not connected to what's hovered
  to 40% opacity (the user's choice, after hiding the other lines, then
  60%): over a line, every other line and every card not at its ends;
  over a card (added in review), every card and line not directly
  connected to it. Lit lines are drawn on top, so it's clear which tasks
  a line or a card connects.
areas: [web]
tags: [graph]
related: [h4ByUELIYc0AyrpNtAy2g, 6FtRjJ4PpIVDvt1n2VpP7]
blockedBy: []
pr: 51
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
- "Hide other lines as well." (Replaced by the next one.)
- Changed while the task was being built: "no no, not hide, dim other
  lines and other cards, like opacity 60%". So the other lines are
  dimmed like the other cards, both to about 60% opacity, and the
  hovered line is drawn on top of the others.
- In review round 1 of PR #51: "increase the dim to like 40%". So the
  other cards and lines go to about 40% opacity instead of 60%.
- Also in review round 1: "51 should also work when hovering over a
  card: dim all cards and connections not directly connected to that
  card". This moved card hover from Out of scope into scope (below).

### Behaviour

- **Hover a line:** while the pointer is over an edge, every card that
  isn't at one of its two ends is dimmed (the user's decision: about
  40% opacity, after 60%; it replaced my default of about a third), and the two
  cards it connects stay as they are. Placeholder nodes count as cards.
- **The other lines are dimmed** the same way (the user's decision,
  first "hidden"), and the hovered line stays at full opacity, drawn on
  top of the others, so it can be followed along its whole route.
- **Easy to hit:** a line reacts to the pointer within a few pixels of
  it (my default: about 8px wide at any zoom), not only on its 1.5px
  stroke. Where hit areas overlap, the line nearest the pointer, or the
  one drawn on top, wins.
- **Leaving the line** brings everything back. The change is quick
  (my default: a short fade, around 100ms), never laggy.
- **Hover a card** (review round 1): while the pointer is over a card,
  the card, every line to or from it (either kind, either direction) and
  the cards at the other ends of those lines stay at full opacity; every
  other card and line goes to the same 40%, with the same fade. A
  placeholder counts as a card. A card with no lines leaves only itself
  lit. Cards are drawn over the lines, so with the pointer on a card and
  a line's hit area at once, the card's rule applies. The card's own
  hover and pressed tints, clicks and buttons are unchanged.
- **Nothing else changes:** hovering a line doesn't change the cursor
  much (the background's grab cursor may stay), a click on a line does
  nothing new, dragging the background still pans (no dimming while
  dragging), and cards keep their clicks. Every pane on its own.

### Out of scope

- Keyboard focus highlighting, keyboard or screen reader access to
  edges, and clicking a line. (Highlighting on hovering a card was out
  of scope until review round 1.)

### Docs

- `AGENTS.md`: hovering an edge dims the cards not at its ends and
  the other lines; hovering a card dims the cards and lines not directly
  connected to it.

### Done when

- Hovering an edge dims every card not at its ends and the other lines,
  and hovering a card dims every card and line not directly connected
  to it, at every zoom, and leaving restores them; panning and card
  clicks work as before.
- New logic (e.g. which cards and edges stay lit for a hovered edge)
  comes with tests.
- The report has screenshots of this repo's graph with a line hovered,
  in light and dark.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

Hovering a line in the Graph now dims every card not at either of its
ends and every other line to 40% opacity (60% before review round 1),
with a 100ms fade, and draws the hovered line on top at full opacity.
Since review round 1, hovering a card does the same for the card, its
lines and the cards at their other ends. Leaving restores everything.
Lines react within 8 screen pixels at any zoom. Panning, zooming and
card clicks work as before. Checks pass, PR open.

### What was done

- Each line has an invisible stroke over it, 8 screen pixels wide at
  any zoom. These strokes are the only part of the edges' drawing that
  takes the pointer. They're drawn in the same order as the lines (gray
  under red), so where two overlap, the one drawn on top wins. Cards are
  above all of them and keep their clicks.
- While a line is hovered, all the lines are dimmed as one group to 40%
  (60% until review round 1), and the hovered line is drawn again over
  them at full opacity. Cards not at either end (placeholders too) go to
  40% as well. Both fade in
  and out over 100ms.
- New pure module for the hover logic: each edge's key (pair and
  direction), the highlight for a hovered key (`undefined` once the
  graph no longer has that edge), which nodes are dimmed, and the hit
  width at a given zoom. It has 12 tests.
- AGENTS.md: a "Hovering an edge" paragraph in the Graph's Canvas
  section, and edge hover added to the list of pure modules the tests
  cover.

### Key findings

- Hovering stays cheap. The hovered edge is the edges component's own
  state, so a hover re-renders only that component; its lines are
  memoized, so the only DOM change is one class on the lines' group and
  the extra line on top. Cards are dimmed by setting a `data-dimmed`
  attribute on the node list's items. They're matched to nodes by their
  order in the list, the same way they're measured. No card re-renders,
  the graph isn't laid out again, and nothing outside the pane changes.
  React leaves the attribute alone because it doesn't manage it. The
  attribute is set again whenever the graph changes, and removed when
  the edges unmount.
- Checked in Chrome (headless, against this repo's tasks). The root was
  h4ByUELIYc0AyrpNtAy2g, with links followed both ways: 11 nodes and 10
  edges.
  - Hovering a line dims 9 of the 11 cards, and moving off it restores
    all of them.
  - At the Fit zoom (73%), a point 3.5 screen px from the line
    highlights it and one 6px away doesn't.
  - A drag that starts on a line pans the canvas, with nothing dimmed.
  - A click on a card still opens the dialog.
- Screenshots (this repo's graph, a line hovered):
  - 100%, light: `h1-01-hover-light.png`
  - 100%, dark: `h1-02-hover-dark.png`
  - Fit zoom, dark: `h1-03-fit-hover-dark.png`
  - Fit zoom, light: `h1-04-fit-hover-light.png`

  They're in the orchestrator's scratchpad `shots` folder, listed in the
  PR.

### Decisions

- **Browser hit-testing, not nearest-line math.** The wide invisible
  strokes let the browser decide what the pointer is over, so there's no
  JavaScript on pointer moves. Where two hit areas overlap (channel
  tracks are 6px apart, and closer on screen when zoomed out), the one
  drawn on top wins. The task allows that. I rejected finding the
  nearest line on every pointer move: it costs more and needs the
  pointer converted to graph coordinates.
- **Dim the lines as one group, and draw the hovered line twice.** One
  opacity on the group of lines is a single change, and lines that cross
  don't darken where they overlap. Drawing a second copy of the hovered
  line on top puts it above the others without reordering the DOM.
  Reordering would make the hit areas fire leave and enter events.
- **A drag ends the hover.** Pressing on a line clears the hover, so
  nothing is dimmed while dragging. It comes back the next time the
  pointer comes onto a line.
- **Cursor:** lines keep the background's grab cursor. A click on a
  line does nothing.
- **Card click handling and card rendering are unchanged**, so the
  merge with 6FtRjJ4PpIVDvt1n2VpP7 stays simple. The only change in the
  cards' list is its class, which adds the dimming styles.

### Review round 1

- The user: "increase the dim to like 40%". The other cards and lines
  now go to 40% opacity instead of 60%. The hovered line, its two cards,
  drawing the hovered line on top and the 100ms fade are unchanged. The
  opacity is now named once each for the cards and for the lines in the
  canvas code. AGENTS.md was updated to match.
- New screenshots of the same hovered line at the Fit zoom (73%, so
  the rows above the root show too):
  `h2-hover-light.png` and `h2-hover-dark.png`, in the orchestrator's
  scratchpad `shots` folder.
- The user: "51 should also work when hovering over a card: dim all
  cards and connections not directly connected to that card". Done:
  - Hovering a card lights the card, every line to or from it (either
    kind, either direction) and the cards at their other ends. Every
    other card and line goes to 40%, and the lit lines are drawn on
    top. A card with no lines lights only itself.
  - The pure logic now handles both cases: what a hovered edge or a
    hovered node lights, as sets of node ids and edge keys (`undefined`
    when the graph no longer has it). The tests (20 now) cover cycles, a
    card linked to itself, a pair linked both ways, a pair with a
    blockedBy one way and a related the other, and a card with no lines.
  - A card's hover is read from `pointerover`/`pointerout` listeners on
    the node list, matched to a node by the item's order, like the
    dimming. The cards' rendering and click handling are untouched, so
    PR #50's change to card clicks merges cleanly. Hovering a card still
    re-renders only the edges component, with no layout.
  - The edge and card hovers are kept apart: when both are set (the
    pointer moved from a line onto a card over it), the card wins, since
    it's drawn on top. A drag of the background clears both.
  - Checked in headless Chrome on this repo's graph. The root was
    h4ByUELIYc0AyrpNtAy2g, with links both ways and Related at All (43
    nodes). Every card was hovered in turn, and each lit between 1 and
    10 lines and the matching cards, the rest dimmed (the root: 10
    lines, 11 cards). Moving between a
    card's title and its subtitle keeps the highlight. Moving onto the
    background clears it, a card click opens the dialog, and nothing is
    lit while dragging.
  - Screenshots of a card hovered, at 40% zoom: `h2-card-hover-light.png`
    and `h2-card-hover-dark.png`, in the same folder.
- `yarn lint` and `yarn test` pass.
- Retitled from "Highlight a Graph edge's two cards on hover", since the
  task now covers card hover too.
- Merged main after PR #50 (Shift+click a card to make it the root, and
  Back and Forward through the roots) was merged.
  - The canvas code merged without conflicts.
  - AGENTS.md conflicted: both PRs added a paragraph at the same place.
    Both are kept, Shift+click first.
  - Checked in headless Chrome after the merge:
    - Shift+click on a hovered card makes it the root, with no dialog.
    - Hovering cards and lines lights and dims as before in the new
      root's graph, after Back and after Forward.
    - The canvas is remounted on a root change, so the hover starts
      afresh. Nothing is lit until the pointer moves.

### Follow-ups

- Highlight on keyboard focus: light a card's links while the card's
  title button has the focus, as on hover (out of scope here).
