---
title: Collapse kanban columns
version: 2
status: backlog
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
