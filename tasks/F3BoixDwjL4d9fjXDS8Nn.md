---
title: Simplify the vertical board layout
version: 4
status: cancelled
updatedAt: 2026-10-25T11:20:10.205Z
summary: >-
  Cancelled before any work started: the user changed their mind. It would
  have shown one card per row in the vertical layout, and collapsed strips
  without a background that light up on hover.
areas: [web]
related: [wkSsgh5zllCPz63davoV1, jBf6xnMJ9tkm9W09dcyTI]
---

Polish the vertical board layout from task `wkSsgh5zllCPz63davoV1`
(`VerticalColumn` in `packages/web/src/pages/Dashboard.tsx`, styles in
`packages/web/src/index.css`).

**Order:** start from a `main` that includes task `jBf6xnMJ9tkm9W09dcyTI`
(the lock icon next to the chevron, and `components/icons/`). It edits the
same column headers and strips.

**The user's request:** "There should be just one task per line in the
vertical view, simpler. Also, collapsed columns should not have a
background, but they could light up on hover." (The user first asked to
move the task count closer to the title too, then withdrew it: "do not
move the task counter, it's good how it is." Leave the count where it is.)

**1. One task per line.** In the vertical layout, cards are a single list,
one card per row, each as wide as the column (like the horizontal layout's
`space-y-2` list), instead of today's responsive grid
(`grid-cols-[repeat(auto-fill,minmax(18rem,1fr))]`). The card itself
(`TaskCard`) is unchanged. The unreadable-files strip keeps its grid.

**2. Collapsed strips without a background.** In the vertical layout, a
collapsed column's strip has no `bg-grouped-secondary` card: it's just the
row (dot, title, chevron, lock, count) on the page background, like the
expanded header. **On hover it lights up**: a subtle rounded background,
e.g. `bg-fill-tertiary`, with a short transition (none under
`prefers-reduced-motion`). The hover is visual only (my default): the
chevron stays the control, the strip isn't a button. Light and dark, theme
tokens only.

- **Only the vertical layout (my reading):** the user asked this while
  talking about the vertical view, so the horizontal sideways strips keep
  their card background. If the user later wants the same there, that's a
  new task.

**Out of scope:** the horizontal layout, the task count's position, the
cards' content, saving anything. No tests (the user: "no tests for now");
keep the existing ones passing.

**Docs:** update `AGENTS.md`'s `web` note where it describes the vertical
layout (cards one per row instead of a responsive grid; collapsed strips
without a background, lit on hover).

Done when:

- In the vertical layout, every column shows one card per row.
- Collapsed vertical strips have no background and light up on hover, in
  light and dark. Horizontal strips are unchanged.
- The count stays where it is today.
- Collapsing and expanding still animate, with no animation under reduced
  motion; the chevron and lock still work.
- `yarn lint`, `yarn test` and the web's real type check
  (`npx tsc -p tsconfig.app.json --noEmit` in `packages/web`) pass.

## Report

Cancelled by the user before any work started: they changed their mind. Not
replaced by another task; the vertical layout stays as task
`wkSsgh5zllCPz63davoV1` and `jBf6xnMJ9tkm9W09dcyTI` left it.
