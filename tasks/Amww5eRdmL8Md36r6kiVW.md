---
title: Collapse kanban columns
version: 4
status: finished
updatedAt: 2026-10-25T11:16:24.960Z
summary: >-
  Empty status columns collapse to narrow strips and expand when a task arrives;
  a chevron overrides that by hand (board state, never saved). Animated with CSS
  only, not under reduced motion.
areas: [web]
related: [DoRZimJcK0L0y2FVX317e, zKFFfRdxw3Om5fq2T0Ong]
pr: 13
---

Make the board's status columns collapsible
(`packages/web/src/pages/Dashboard.tsx`, the board from task
`DoRZimJcK0L0y2FVX317e`).

**Order:** runs in parallel with task `zKFFfRdxw3Om5fq2T0Ong` (the theme
picker), which adds a control in the top right corner and may move the board
header's connection status, and also edits `index.css`, `router.ts` and
`AGENTS.md`. To keep conflicts small: don't change the board header or
`router.ts`, put any CSS in its own commented block in `index.css`, and keep
the `AGENTS.md` change to one line. Whichever merges second is rebased.

**The user's request:**

- **An empty column collapses automatically.** When a task arrives in it
  (live, over the websocket), it expands again. When its last task leaves,
  it collapses.
- **A collapsed column's title is spelled sideways**: a narrow vertical strip
  as tall as the column area, with the title running vertically (CSS
  `writing-mode`). Keep the colored dot and the task count on the strip.
- **A chevron next to the column's name overrides it by hand**:
  - Clicking it collapses an expanded column or expands a collapsed one,
    empty or not.
  - The chevron is on the expanded column's header and on the collapsed
    strip, and points the way the column will open or close.
  - It's a real `<button>` with an `aria-label` (e.g. "Collapse To do") and
    `aria-expanded`, usable with the keyboard.

**Override rules (my defaults; record changes under Decisions):**

- Each column is either automatic (collapsed exactly when empty) or set by
  hand. Clicking the chevron sets it by hand to the opposite of what is
  shown.
- A hand setting sticks while the page is open, even when tasks arrive or
  leave. An expanded empty column stays expanded, and a collapsed column
  with tasks stays collapsed and shows its count.
- **Not saved anywhere**, like the theme (the user's rule for the theme
  task): React state in the board, gone when you leave the project or
  reload. Don't use storage.
- The state is per page, so a different project starts automatic again.

**Look:** use the theme tokens in `packages/web/src/index.css` and work in
light and dark. Expanded columns keep their width. The collapsed strip is
narrow (about the height of a header row, e.g. 40–48px), with the same
rounded, grouped look as the cards. The other columns use the freed space or
the board just gets narrower; either is fine.

**Transition (user's request: "I want the CSS transition on the collapse"):**
collapsing and expanding animate with a CSS transition, both when the user
clicks the chevron and when a column collapses or expands automatically.

- Animate the width, about 200–300ms with an ease curve.
- The title turns between horizontal and sideways without jumping, e.g. by
  fading the content out and back in, or by cross-fading the two layouts.
- Cards must not reflow visibly while the column narrows: hide them or keep
  their width during the animation.
- Plain CSS (Tailwind classes or `index.css`); no animation library.
- Respect `prefers-reduced-motion`: no animation when it's set.
- Record how you did it under Decisions.

**Out of scope:** saving the collapse state, collapsing the unreadable-files
strip, and drag and drop. No tests (the user: "no tests for now"); keep the
existing ones passing.

**Docs:** a line in `AGENTS.md`'s `web` note about collapsing (automatic
when empty, hand override in React state, not saved).

Done when:

- On a project where some statuses have no tasks, those columns show as
  narrow vertical strips with sideways titles. The others are full columns.
- Moving a task's file into an empty status (edit its `status`) expands that
  column live. Moving the last one out collapses it.
- The chevron collapses a full column and expands an empty one. The hand
  setting survives tasks arriving and leaving, and resets on reload.
- Collapsing and expanding animate smoothly, both by hand and automatically,
  with no reflow of the cards. With reduced motion there is no animation.
- It looks right in light and dark, in the browser and in Electron.
- `yarn lint`, `yarn test` and the web's real type check
  (`npx tsc -p tsconfig.app.json --noEmit` in `packages/web`) pass.

## Report

### Summary

Done. Empty status columns collapse to narrow strips with sideways titles
and expand again live when a task arrives. A chevron next to each column's
name overrides that by hand until the page is reloaded. Collapsing and
expanding animate with plain CSS transitions, and nothing animates under
`prefers-reduced-motion`.

### What was done

- `packages/web/src/pages/Dashboard.tsx`: the columns moved into a `Board`
  component, keyed by `project.id` so another project starts automatic. It
  keeps `collapsedByHand: Partial<Record<TaskStatusDto, boolean>>` in
  `useState`; a column is `collapsedByHand[status] ?? tasks.length === 0`.
  A new `Column` renders both layouts: the full column (header with dot,
  name, chevron `<button aria-label="Collapse X" aria-expanded="true">`,
  count; cards) and, on top of it, the strip (chevron `<button
  aria-label="Expand X" aria-expanded="false">`, dot, title in
  `writing-mode: vertical-rl`, count). The hidden layer is `inert`, and the
  strip also gets `pointer-events-none` while hidden. After a chevron click,
  focus moves to the other layer's chevron, so keyboard users keep their
  place.
- `packages/web/src/index.css`: a separate commented block at the end
  (`.board-column`, `-body`, `-strip`, plus the reduced-motion override).
- `AGENTS.md`: one line in the `web` note.
- I didn't touch the board header or `router.ts`.

### Key findings

- I checked this in headless Chrome over CDP (standalone server on 3200,
  temporary `DATA_DIR`, throwaway repo), in light and dark:
  - Backlog and Cancelled (empty) start as 44px strips.
  - Moving a task's `status` to `cancelled` expanded Cancelled live, and
    moving it back collapsed it.
  - Hand-expanded empty Backlog stayed expanded after it got a task and
    emptied again. Hand-collapsed Finished stayed collapsed when a task
    arrived, and its strip count went to 4.
  - Everything was automatic again after a reload.
  - Focus moved to the other chevron after each click.
  - With emulated `prefers-reduced-motion: reduce`, the transition durations
    are `0s` and the column is 44px wide 30ms after the click.
- Electron (`SERVER_PORT=3201`, temporary `--user-data-dir`) behaves and
  looks the same.

### Decisions

- **The override rules are as given:** auto, or set by hand to the opposite
  of what is shown. A hand setting sticks until reload or until you leave
  the project. If you click a column back to what the automatic state would
  be, it's still marked as set by hand. This is simpler, and you can't see
  the difference until tasks arrive or leave.
- **The transition** (`index.css`) works like this:
  - The section animates `width`, `min-width` and `flex-grow` over 250ms
    `ease-in-out`, between `w-11 min-w-11 grow-0` (44px) and
    `w-64 min-w-64 grow`.
  - Collapsing: the full column fades out in 100ms, then the width shrinks
    (100ms delay), then the strip fades in (300ms delay).
  - Expanding: the strip fades out in 100ms while the width grows, then the
    full column fades in (250ms delay).
  - So the title never turns while it's visible: the two layouts
    cross-fade, and each is only visible at its own width.
  - The full column's content has `min-w-64` inside an `overflow-hidden`
    section, so its cards are clipped rather than reflowed, and they're
    transparent during the width change anyway.
  - When collapsed, the hidden full column is `absolute`, so a
    hand-collapsed full column doesn't keep the board tall.
- **The freed space goes to the other columns** (they keep `flex-grow`), so
  their cards widen or narrow with the animation. The task allowed either
  option; the animating column's own cards never reflow visibly.
- The strip is 44px, a `rounded-xl bg-grouped-secondary` card as tall as the
  board. The title reads top to bottom (`vertical-rl`, not rotated).
- The chevron sits right after the column's name and points left on the
  expanded header and right on the strip.
- The CSS block is unlayered, so it beats Tailwind utilities. It only sets
  `transition`/`opacity`, which no utility on these elements sets.

### Follow-ups

- The `AGENTS.md` line is one long line, to keep conflicts with the theme
  task small. It could be rewrapped to 80 columns after both merge.
