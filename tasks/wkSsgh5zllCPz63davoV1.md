---
title: Switch the board between horizontal and vertical layouts
version: 4
status: finished
updatedAt: 2026-10-25T11:16:24.960Z
summary: >-
  A board toolbar with a layout switcher toggles the board between horizontal
  columns and a vertical stack. The layout is `Root` state, never stored; hand
  collapse settings are shared by both layouts.
areas: [web]
related: [Amww5eRdmL8Md36r6kiVW]
pr: 15
---

The kanban board (`packages/web/src/pages/Dashboard.tsx`) shows its five
status columns side by side, left to right. Add a second layout that shows
the same board **one column under the other, top to bottom**, and a switcher
to choose between them.

**The user's request:**

- "What if we also had possibility to display the same board one column
  under the other so from top to bottom."
- "Collapsing still works, but in the top bottom view the collapsed column
  titles stay horizontal."
- "There should be a switcher next to theme switcher that switches from
  horizontal to vertical view." **Replaced by the user's correction:** "the
  switcher should be shown only on the project view, maybe not next to the
  themes, maybe on top of the board on the right side. It will be the first
  of the controls on the board toolbar; the board toolbar will be evolved to
  add controls that modify what the board shows."

**The two layouts:**

- **Horizontal** (today's board, the default): unchanged. Columns left to
  right, an empty column collapses to a 44px strip with its title sideways.
- **Vertical** (new): the same five columns in the same order (Backlog at
  the top, Cancelled at the bottom), each as wide as the board, stacked top
  to bottom. The page scrolls down rather than the board scrolling sideways.
  Cards keep their look (wide rounded cards, title, id, worktree). Lay the
  cards out as you see fit, e.g. a single list or a responsive grid of
  cards inside each section; record the choice under Decisions.
- The unreadable-files strip and the header stay as they are in both.

**Collapsing in the vertical layout:**

- Same rules as horizontal (task `Amww5eRdmL8Md36r6kiVW`): an empty column
  collapses on its own and expands when a task arrives; the chevron sets it
  by hand, and a hand setting sticks while the page is open, in React state,
  never saved.
- **A collapsed column is a short, full-width horizontal strip** (about one
  header row tall) with **its title horizontal** (user's request), plus the
  dot, the count and the chevron. No `writing-mode` here.
- The chevron points the way the column will go (e.g. down to expand, up to
  collapse); same `<button>`, `aria-label`, `aria-expanded` and focus
  handling as today.
- Animate it like the horizontal collapse: a CSS transition of the height
  (e.g. the `grid-template-rows: 0fr → 1fr` technique, since `height: auto`
  doesn't transition), with no visible reflow of the cards and no animation
  under `prefers-reduced-motion`. Plain CSS, in the `.board-column` block in
  `index.css` or a sibling block.
- **Hand settings are shared by both layouts (my default):** a column you
  collapsed by hand stays collapsed when you switch layout. Switching the
  layout itself may jump without animation.

**The board toolbar (user's decision):**

- A new **board toolbar**: a row on top of the board, on the project page
  only, with its controls on the **right side**. Put it right below the
  page header, above the unreadable-files strip and the columns. It isn't
  fixed: it scrolls with the page. It must not sit under the theme picker,
  which stays fixed in the top right corner (`Root.tsx`), unchanged and on
  every page.
- **It will grow** (the user: it "will be evolved to add controls that
  modify what the board shows"). Make it its own component (e.g.
  `BoardToolbar`) that's easy to add controls to, e.g. a right-aligned flex
  row with a gap. The layout switcher is its **first** control, and the
  only one for now. Don't add placeholders for future controls.

**The layout switcher:**

- An Apple-style segmented control in the toolbar, the same look as the
  theme picker (`ThemePicker` in `packages/web/src/pages/Root.tsx`): a
  `role="radiogroup"` with an `aria-label` (e.g. "Board layout"), native
  radio inputs, usable with the keyboard. Two segments, horizontal and
  vertical. Icons (e.g. columns / rows glyphs as inline SVG) with
  accessible names, or short labels: your call, record it. If you share
  code with `ThemePicker` (e.g. a `SegmentedControl` component), keep the
  theme picker looking and behaving the same.
- **State (my default, following the user's theme rule): React state,
  start `horizontal`, never stored anywhere** (no storage, URL, server or
  `window.native`). It lives in `Root` (a `useState`) and reaches the board
  through a React context, so it survives navigating to the welcome page,
  another project and back. A reload or a new window starts horizontal.
  AGENTS.md: "If a page needs the theme, share it through a React context
  from `Root`". Put the context in its own module so React hot reload keeps
  working.

**Out of scope:** saving the layout or the collapse state, drag and drop,
other layouts. No tests (the user: "no tests for now"); keep the existing
ones passing.

**Docs:** `AGENTS.md`'s `web` note: the board toolbar (where it sits, that
board controls go there), the two layouts, the switcher and where its state
lives, and collapsing in the vertical layout.

Done when:

- The project page has a board toolbar above the board with the switcher on
  the right, and the switcher changes the board between horizontal and
  vertical at once, without a reload. Other pages have no switcher, and the
  theme picker is unchanged.
- In vertical, the five columns are stacked top to bottom, full width; empty
  ones are short strips with horizontal titles, and moving a task's `status`
  into or out of a column expands or collapses it live, animated.
- The chevron works in both layouts; a hand setting survives switching
  layouts and resets on reload.
- Navigating between the welcome page and a project keeps the layout; a
  reload goes back to horizontal. Nothing is written to storage.
- With reduced motion there is no animation.
- It looks right in light and dark, in the browser and in Electron.
- `yarn lint`, `yarn test` and the web's real type check
  (`npx tsc -p tsconfig.app.json --noEmit` in `packages/web`) pass.

## Report

### Summary

Done. The project page has a board toolbar under the header with a layout
switcher on its right; the board switches between the horizontal layout
(unchanged) and a new vertical one at once. Collapsing works in both, and
hand settings carry over between them. The layout is `Root` state shared
through a context, never stored.

### What was done

- `packages/web/src/boardLayout.ts` (new): `BoardLayout` type,
  `BoardLayoutContext` and `useBoardLayout()` (throws outside `Root`).
- `packages/web/src/pages/Root.tsx`: `useState<BoardLayout>('horizontal')`,
  provided around the `<Outlet />`. `ThemePicker` now uses the shared
  `SegmentedControl` (same classes, same fixed corner box).
- `packages/web/src/components/SegmentedControl.tsx` (new): the theme
  picker's radiogroup, made generic; options may have an `icon`, then the
  label is a `sr-only` name plus a `title` tooltip.
- `packages/web/src/components/BoardToolbar.tsx` (new): right-aligned flex
  row (`justify-end gap-2`) with the `LayoutSwitcher` ("Board layout"
  radiogroup, Horizontal / Vertical with columns / rows SVG icons).
- `packages/web/src/pages/Dashboard.tsx`: toolbar after the header;
  `Board` reads the layout and renders `Column` (horizontal, unchanged) or
  the new `VerticalColumn`; shared `ColumnProps` and `useChevronFocus`;
  `Chevron` gets `up` / `down`.
- `packages/web/src/index.css`: `grid-template-rows` added to the
  `.board-column` transition; the opacity and reduced-motion rules are
  shared by both layouts.
- `AGENTS.md`: the web note describes the toolbar, both layouts, the
  switcher and where its state lives, and vertical collapsing.

### Key findings

- Checked live in an Electron window (scripted, against the standalone
  server on 3400 with a temporary `DATA_DIR` and a throwaway repo): both
  layouts in light and dark; in vertical the empty Backlog/Cancelled are
  40px strips; collapsing To do by hand moves focus to its expand chevron;
  switching back to horizontal keeps To do collapsed and Backlog expanded;
  the welcome page has only the theme picker; welcome → project keeps
  vertical; reload → horizontal; local/session storage stay empty;
  changing a task's `status` to `backlog` on disk expands Backlog live and
  changing it back collapses it.
- Not run: the full `app` (`SERVER_PORT=3401`); the page was the browser
  build in Electron's Chromium, and the `electron` build differs only in
  the preload.

### Decisions

- **Cards in vertical:** a responsive grid,
  `repeat(auto-fill, minmax(18rem, 1fr))`, the same as the unreadable-files
  strip, so a wide window shows several cards per row.
- **Switcher segments:** icons (three columns / three rows), with
  `sr-only` names "Horizontal" / "Vertical" and the same as tooltips.
  Icon segments are as tall as text ones (`min-h-[1.5em]`).
- **Vertical strip layout:** dot, title, chevron, count on the right,
  exactly like the expanded header (which is `h-10` there), so the two
  line up when they cross-fade. Chevron points down to expand, up to
  collapse.
- **Switching layouts remounts the columns** (keyed by layout), so it jumps
  instead of animating widths into heights. The "focus the other chevron"
  state remembers the layout it was clicked in, so a switch doesn't move
  focus off the switcher.
- New shared components go in a new `web/src/components/` folder, not
  `pages/`, which holds route pages.
- `useBoardLayout` throws without the provider instead of falling back to
  a default, so a missing provider is caught at once.

### Follow-ups

- None needed. The toolbar is ready for more board controls.
