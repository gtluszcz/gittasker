---
title: Show a lock on hand-collapsed columns, and an icons folder
version: 3
status: to_do
updatedAt: 2026-10-25T10:25:40.501Z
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
