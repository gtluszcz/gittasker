---
title: Choose the theme (auto, light, dark) in the top right corner
version: 4
status: finished
updatedAt: 2026-10-25T11:16:24.960Z
summary: >-
  An Auto / Light / Dark segmented control sits in the top right corner of every
  page. The choice is `Root`'s `useState`, never stored.
areas: [web]
related: [DoRZimJcK0L0y2FVX317e]
pr: 12
---

Let the user pick the color theme: **Auto / Light / Dark**, with a control in
the **top right corner** of every page. Auto follows the system
(`prefers-color-scheme`), as the web does today.

**State (user's decision): "don't save it anywhere, keep it in React state as
a root state, lives as long as the window lives."**

- A `useState` in the root of the React tree, e.g. a root route component
  that replaces `component: Outlet` in `packages/web/src/router.ts` and
  renders the picker plus `<Outlet />`. Start at `auto`.
- No `localStorage`, cookies, server, URL or `window.native`. A reload or a
  new window starts at Auto again; navigating between pages keeps the choice.
- If a page needs the theme later, share it through a React context from the
  same root; don't add a store outside React.

**Applying it:**

- The colors are Tailwind v4 tokens in `packages/web/src/index.css` (task
  `DoRZimJcK0L0y2FVX317e`): light values in `@theme`, dark values in a
  `@media (prefers-color-scheme: dark)` block. Keep them defined once per
  mode, and add an override on the root element, e.g. a `data-theme`
  attribute on `<html>` that the root component sets in an effect:
  - `auto`: no attribute (or `auto`); the media query decides, as today.
  - `dark`: the dark values, whatever the system says.
  - `light`: the light values, even when the system is dark.

  For example, the dark values apply under
  `@media (prefers-color-scheme: dark) { :root:not([data-theme='light']) }`
  and under `:root[data-theme='dark']`. Don't copy the dark values twice
  by hand if you can avoid it (e.g. Tailwind's `@custom-variant`, or one
  shared rule with a selector list); say what you chose under Decisions.
- Set CSS `color-scheme` to match (`light`, `dark`, or `light dark` for
  auto), so scrollbars, form controls and `window.confirm`'s look follow the
  chosen theme where the browser allows it.
- Switching takes effect at once, without a reload. In Auto, changing the
  system theme still switches live.

**The control:**

- An Apple-style segmented control (as in macOS/iOS: a rounded `fill`
  background, the selected segment raised in the card color) with three
  segments: Auto, Light, Dark. Use the existing theme tokens.
- Fixed in the top right corner on every page (welcome, board, not found,
  error, pending), on top of the content. Make sure it doesn't cover the
  board header's connection status, which sits on the right today: move the
  status or leave room for the control.
- Accessible: a group with a label (e.g. `role="radiogroup"` with
  `aria-label="Theme"`, or native radio inputs), keyboard usable, the
  selected one marked.

**Out of scope:**
- Saving the choice anywhere.
- Electron's own theme (`nativeTheme.themeSource`), which is app-wide, not
  per window. The thin Electron side stays unchanged; native dialogs keep
  following the system.
- Tests (the user has said "no tests for now"). Keep the existing ones
  passing.

**Docs:** in `AGENTS.md`, the `web` note: the theme state in the root
component, and how the tokens are overridden.

Done when:

- The control sits in the top right corner of every page, and switching
  Auto / Light / Dark changes every page's colors at once.
- Light stays light on a dark system and Dark stays dark on a light one
  (check with the browser's emulated `prefers-color-scheme`). In Auto,
  switching the emulated scheme switches the page live.
- Navigating between the welcome page and a project keeps the choice; a
  reload goes back to Auto. Nothing is written to storage.
- It works in the browser and in Electron.
- `yarn lint`, `yarn test` and the web's real type check
  (`npx tsc -p tsconfig.app.json --noEmit` in `packages/web`) pass.

## Report

### Summary

Done. Every page has an Apple-style Auto / Light / Dark segmented control in
the top right corner. The choice lives only in the root component's
`useState`: it switches every page at once, survives navigation, and a
reload goes back to Auto. Nothing is stored. Checked in the browser
(Chrome, emulated light and dark systems) and in Electron.

### What was done

- `packages/web/src/pages/Root.tsx` (new): `Root`, the root route's
  component. It holds `useState<Theme>('auto')`, sets `data-theme` on
  `<html>` in an effect (removed for Auto and on unmount), and renders
  `<Outlet />` plus `ThemePicker`: a fixed `top-3 right-4` segmented control
  (`role="radiogroup"`, `aria-label="Theme"`, with visually hidden native
  radio inputs).
- `packages/web/src/router.ts`: the root route's `component` is `Root`
  instead of `Outlet`. The project route's lifecycle code is unchanged.
- `packages/web/src/index.css`: a custom `dark` variant (below), the dark
  tokens moved from the `@media` block to `:root { @variant dark { … } }`,
  and `color-scheme` set per `data-theme` (`light dark` for Auto).
- `packages/web/src/pages/Dashboard.tsx`: the connection status now sits
  right after the project name instead of on the right, so the control
  doesn't cover it.
- `AGENTS.md`: the `web` note's Theme part describes the root state, the
  `dark` variant and `color-scheme`.

### Key findings

- Checked with Playwright (installed in a scratch folder, not a project
  dependency) on the standalone server (port 3100, temporary `DATA_DIR`):
  every mode on both emulated systems gives the expected body color and
  `color-scheme`; Auto switches live when the emulated scheme changes;
  in-app navigation keeps the choice; a reload returns to Auto;
  `localStorage`, `sessionStorage` and cookies stay empty; arrow keys change
  the choice; no page errors. The root `notFoundComponent` renders inside
  `Root`, so the not-found page has the control too.
- Electron (`SERVER_PORT=3101`, `--user-data-dir` in scratch): Dark and
  Light switch the page and `color-scheme` the same way.
- Pressing Tab on the board focuses its sideways-scrolling container
  (Chrome makes scroll containers focusable), which scrolls the page a
  little. That was already the case before this task.

### Decisions

- **Dark values written once:** Tailwind's `@custom-variant dark` with two
  `@slot`s: `:where([data-theme="dark"], [data-theme="dark"] *)`, and,
  inside `@media (prefers-color-scheme: dark)`,
  `:where(:not([data-theme="light"], [data-theme="light"] *))`. The tokens
  use it as `:root { @variant dark { … } }`; Tailwind writes the two rules.
  Any future `dark:` utility follows the choice too. Rejected: CSS
  `light-dark()` driven by `color-scheme`, which would restructure every
  token, and which Lightning CSS may rewrite for older targets.
- **Native radio inputs** (`sr-only`) inside labels, not buttons with
  hand-written arrow-key handling: the browser provides the keyboard
  behavior and the checked state. The focus ring is `has-focus-visible`.
- **Look:** a `bg-fill` track; the selected segment is `bg-grouped-secondary`
  with `shadow-sm` in light mode. In dark mode the card color is darker
  than the track, so the segment looked sunken; it uses
  `dark:bg-system-gray/60` instead, close to macOS's dark segmented control.
  The selected label isn't bold, so segments don't change width. The
  control sits on an opaque `bg-grouped` backing because `fill` is
  translucent, and a scrolled board would show through it otherwise.
- **No context yet:** no page needs the theme, so `Root` keeps it to
  itself; the comment there says to add a context if one does.
- The picker comes after `<Outlet />` in the DOM, so it is last in the Tab
  order.

### Follow-ups

- Optional: keep Tab from stopping on the board's scroll container (e.g.
  `tabIndex={-1}`, at an accessibility cost), if the scroll jump bothers
  anyone.
