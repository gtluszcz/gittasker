---
title: Show a lock on hand-collapsed columns, and an icons folder
version: 4
status: finished
updatedAt: 2026-10-25T11:16:24.960Z
summary: >-
  A column set by hand shows a lock next to its chevron, in both layouts;
  clicking it makes the column automatic again. All icons moved to
  web/src/components/icons/.
areas: [web]
related: [Amww5eRdmL8Md36r6kiVW, wkSsgh5zllCPz63davoV1]
pr: 16
---

Builds on the column collapsing of task `Amww5eRdmL8Md36r6kiVW` and the
vertical layout of task `wkSsgh5zllCPz63davoV1` (both in
`packages/web/src/pages/Dashboard.tsx`). Today a column is automatic
(collapsed exactly when empty) until its chevron is clicked; from then on
it's set by hand (`collapsedByHand` in `Board`) until reload, and nothing
shows which columns are set by hand. Make that visible and undoable.

**The user's request:** "I need to distinguish when the column is
overridden: I want to see a lock icon next to the chevron. Clicking on a
chevron chooses between opened and closed override. Clicking on a lock icon
removes the override. When there is no override the lock icon is not
displayed. Use Apple icons as SVG, create an icons folder, either SVG in
assets or inlined SVG in JSX in components."

**Behavior:**

- **Chevron:** unchanged. A click sets the column by hand to the opposite of
  what's shown (expanded ↔ collapsed), and it stays that way while the page
  is open, whatever tasks arrive or leave.
- **Lock:** shown **only when the column is set by hand**, right next to its
  chevron, in both states and both layouts: on the expanded column's header
  and on the collapsed strip (horizontal: the sideways strip, so the lock
  sits under the chevron; vertical: the horizontal strip, beside it).
- **Clicking the lock removes the override:** the column goes back to
  automatic, so it collapses or expands to match whether it's empty (with
  the usual animation), and the lock disappears.
- A column clicked back to what the automatic state would be is still set by
  hand, and shows the lock (the rule from task `Amww5eRdmL8Md36r6kiVW`; the
  lock now makes it visible).
- The overrides stay React state in `Board`, never saved, shared by both
  layouts, as today.
- **Accessibility:** the lock is a real `<button>` with an `aria-label`
  such as "Unlock To do (back to automatic)" and a matching `title`
  tooltip, usable with the keyboard. After a click it disappears, so move
  the focus to the chevron of the column's visible state (like the chevron
  focus handling today). Extend the chevrons' `aria-label`s if useful,
  e.g. "Collapse To do" stays as it is.
- Showing or hiding the lock must not shift the title, count or chevron
  around noticeably. A fade is nice but not required. No animation under
  `prefers-reduced-motion`.

**Icons (user's request): Apple-style, as SVG, in an icons folder.**

- **Don't copy SF Symbols' artwork:** Apple's license allows SF Symbols only
  in mockups and apps for Apple platforms, not in a web app. Draw simple SVGs
  in the SF Symbols style instead, e.g. `lock.fill` (a filled padlock body,
  rounded shackle) and `chevron.right`: rounded caps and joins, stroke
  weights matching today's chevron, `currentColor`, `viewBox` 16×16 or
  similar. Name them after the SF Symbol they resemble.
- **Inlined SVG in JSX (my choice of the user's two options):** one
  component per icon in a new folder `packages/web/src/components/icons/`,
  e.g. `Chevron.tsx` (with the `direction` prop) and `Lock.tsx`. They pass
  through `className` and set `aria-hidden="true"`. No asset loader or
  `<img>`, so `currentColor` and the theme tokens keep working.
- **Move the existing inline icons there** too: `Chevron` from
  `Dashboard.tsx`, and `ColumnsIcon` / `RowsIcon` from
  `components/BoardToolbar.tsx` (the layout switcher, task
  `wkSsgh5zllCPz63davoV1`). Keep how they look.
- Color: the lock in `text-label-secondary` (like the chevron) or
  `system-orange`/`system-blue` if it reads better as a state; your call,
  record it. Use the theme tokens only; check light and dark.

**Out of scope:** saving overrides, a "reset all" control (could go in the
board toolbar later; list it under Follow-ups if useful), other icons. No
tests (the user: "no tests for now"); keep the existing ones passing.

**Docs:** `AGENTS.md`'s `web` note: the lock (shown when set by hand,
click to go back to automatic) and the icons folder (where icons go, and
that they're drawn in the SF Symbols style, not copied).

Done when:

- An automatic column shows no lock. Clicking its chevron collapses or
  expands it and shows the lock next to the chevron.
- Clicking the lock makes the column automatic again: it collapses if it's
  empty and expands if it has tasks, and the lock disappears. The focus
  lands on the column's chevron.
- It works in both layouts, expanded and collapsed, in light and dark, in
  the browser and in Electron.
- The icons live in `packages/web/src/components/icons/`, and nothing else
  under `packages/web/src` has inline `<svg>` icons.
- `yarn lint`, `yarn test` and the web's real type check
  (`npx tsc -p tsconfig.app.json --noEmit` in `packages/web`) pass.

## Report

### Summary

Done. A column set by hand shows a lock next to its chevron, in both
layouts and both states. Clicking the lock makes the column automatic
again and moves the focus to its chevron. The lock's space slides open and
shut (the user's later request), pushing what follows right or down. All
icons now live in `packages/web/src/components/icons/`. The horizontal
columns no longer cut off their header buttons' focus rings (the user's
later request).

### What was done

- New `packages/web/src/components/icons/`: `Chevron.tsx` (`chevron.right`,
  `direction` prop, moved from `Dashboard.tsx`), `LockFill.tsx`
  (`lock.fill`, new), and `RectangleSplit3x1.tsx` / `RectangleSplit1x3.tsx`
  (the layout switcher's `ColumnsIcon` / `RowsIcon`, moved unchanged from
  `components/BoardToolbar.tsx`). They're inline SVG, hand-drawn, with
  `currentColor`, `aria-hidden`, and `className` passed through. No other
  inline `<svg>` is left under `packages/web/src`.
- `packages/web/src/pages/Dashboard.tsx`: `Board` passes `byHand` and
  `onUnlock` (which sets the column's override back to `undefined`) to
  both column components. The new `UnlockButton` sits right after each
  chevron (in the header rows and the vertical strip; in the horizontal
  strip it's stacked under the chevron). Its `aria-label` and `title` are
  "Unlock To do (back to automatic)".
- Focus: `Board`'s `toggled` became `focus` with a `request` counter, and
  `useChevronFocus` focuses once per request. This was needed for a lock
  click that changes nothing visible (a column set by hand to what
  automatic would be anyway): `collapsed` doesn't change, so the old
  effect wouldn't rerun. It also stops a remount (switching layouts back)
  from taking the focus with an old request.
- Focus rings: in the horizontal layout, the column's `overflow-hidden`
  (needed for the width animation) cut off the top of the header chevron's
  ring. That was there before this task, and it hit the lock too. Now the
  column starts 4px higher (`-mt-1`, with `pt-1` on the body and `top-1`
  on the strip, and `-mt-1 pt-1` on the scrolling board so the extra 4px
  isn't clipped there). Measured positions of the chevron, title, count
  and strip contents are identical to before. The lock's clipping wrapper
  has `p-0.5 -m-0.5`, so its ring is drawn outside the button, the same
  as the chevron's.
- `AGENTS.md`: the lock in the board note, and a new **Icons** note (where
  icons go; they're drawn in the SF Symbols style, not copied).

### Key findings

- Checked live with the standalone server (port 3500) in headless Chromium
  and in Electron (`SERVER_PORT=3501`, temp `--user-data-dir`), in light
  and dark, in both layouts. An automatic column shows no lock, and a
  chevron click shows it. Unlocking (mouse and keyboard) collapses or
  expands the column to match its tasks, hides the lock and focuses the
  right chevron. A hand setting equal to the automatic one still shows the
  lock. I checked the focus-ring fix in Chromium only (a CSS-only change
  after the Electron run).
- Measured the slide: in the sideways strip, the dot moves 26px down over
  about 200ms when the lock appears, and back up when it goes. With the
  lock hidden, the chevron, title and count are exactly where they were
  before any click (the hidden slot takes no space).
- Playwright's `connectOverCDP` hangs on this Electron. Raw CDP over a
  WebSocket works for driving the window.

### Decisions

- **Slide animation (the user's request, which replaces "no shift"):**
  the lock is always rendered inside a grid slot whose track animates
  `0fr` ↔ `1fr` (columns in rows, rows in the sideways strip) over 200ms
  ease-in-out. An inner `overflow-hidden` wrapper clips the button, and
  the icon fades and scales from 50% along with it. In rows, the hidden
  slot has `-ml-2` to cancel the row's `gap-2`, so it takes no space at
  all. Shown, it has `-ml-1 -my-1` (like the chevron's `-m-1`), so the
  icons are as far apart as the chevron is from the title and the header
  keeps its height. The margin animates too. Hidden, the slot is `inert`
  (out of the tab order and the accessibility tree). Both the slot and the
  icon have `motion-reduce:transition-none`.
- **Lock color:** `text-label-secondary`, like the chevron, so it reads as
  part of the same control; orange or blue would look like a warning or a
  link. Its hover is `bg-fill-tertiary`, like the chevron's.
- **Icon names** follow the SF Symbol each one resembles: `LockFill`,
  `RectangleSplit3x1`, `RectangleSplit1x3`. `Chevron` keeps a `direction`
  prop instead of being four components.
- The chevrons' `aria-label`s are unchanged ("Collapse To do" / "Expand
  To do").

### Follow-ups

- A "reset all" control in the board toolbar that unlocks every column.
