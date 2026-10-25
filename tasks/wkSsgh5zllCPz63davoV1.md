---
title: Switch the board between horizontal and vertical layouts
version: 3
status: to_do
updatedAt: 2026-10-25T10:16:19.621Z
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
