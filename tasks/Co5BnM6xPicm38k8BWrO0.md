---
title: Open a task's details in a dialog from its card
version: 4
status: backlog
updatedAt: 2026-10-25T11:25:09.630Z
summary: >-
  Clicking a task card on the kanban board opens a near full-screen dialog
  with the task's details: title, summary and rendered Markdown body in a
  wide column, every other field in a narrow one. Closes on the X or a click
  outside.
areas: [web]
related: [DoRZimJcK0L0y2FVX317e, jBf6xnMJ9tkm9W09dcyTI]
---

Let the user open any task on the kanban board
(`packages/web/src/pages/Dashboard.tsx`, the board from task
`DoRZimJcK0L0y2FVX317e`) and read all of it, including its body, without
leaving the page.

**The user's request:** "allow to click on a task card in the kanban board
and open a dialog on almost all screen, the dialog displays task details
along with its body. The dialog has two columns, a large and a narrow one.
In the large one we have title, summary and body, in the narrow one we have
all other task related details. You can close the dialog by clicking
outside or clicking X."

**1. Opening.** Every task card (`TaskCard`, in both layouts) opens the
dialog for its task. The whole card is the control: a real button (or a
button covering the card), reachable with the keyboard, with a hover and
focus style that fits the theme. The unreadable-file cards (`BrokenTasks`)
don't open anything (my default; they have no content to show).

**2. The dialog.** Almost the whole window: a modal over the page with a
small margin on every side (e.g. `inset: 1.5rem`), rounded like the cards,
`bg-grouped` / `bg-grouped-secondary` and the other theme tokens only, light
and dark, with a dimmed backdrop. Use the native `<dialog>` with
`showModal()` (my default): it gives the backdrop, focus handling and Escape
to close for free. Two columns:

- **Wide column (left):** the title (large; struck through and muted when
  `cancelled`, like the card), the `summary` below it (left out when empty:
  tasks migrated from before format version 4 have none), then the body
  (`content.description`: the definition and the `## Report`) rendered as
  Markdown. The body is long, so this column scrolls on its own.
- **Narrow column (right):** every other field, as a list of labelled rows:
  - Status (with the column's color and label).
  - Id (monospace, selectable).
  - Worktree (folder name, full path on hover or below it) and the file's
    path (`task.path`).
  - Updated (`updatedAt` as a readable local date and time, the exact ISO
    value on hover).
  - Areas (as small chips).
  - Related: each related task's title and id; **clicking one shows that
    task in the same dialog**. An id that isn't on the board shows just the
    id, not clickable.
  - PR: `#16`, plain text (the web doesn't know the GitHub URL; a link is a
    follow-up).
  - Format version.

  Leave out a row whose value is empty (no areas, no related, no PR).
  Below roughly 768px wide, the narrow column goes under the wide one and
  the whole dialog scrolls instead.

**3. Closing.** An X button (top right of the dialog, `aria-label="Close"`)
and a click on the backdrop outside the dialog both close it; so does
Escape. Focus goes back to the card that opened it. Add the X as a new icon,
`Xmark`, in `packages/web/src/components/icons/` (hand-drawn in the SF
Symbols style like the others, never copied; see `AGENTS.md`).

**4. Live data.** The dialog shows the live task: it keeps only the open
task's id (React state in the dashboard, never stored or put in the URL,
like the layout and theme: my default), and reads the task from the
project store, so edits to the file show up while it's open. If the task
disappears or its file becomes unreadable, the dialog closes.

**Markdown:** render the body with `react-markdown` and `remark-gfm` (for
tables and task lists); adding these two dependencies to `web` is allowed.
Style the rendered Markdown with the theme tokens (headings, lists, code,
inline code, links, tables, horizontal rules) so it reads well in light and
dark, without a typography plugin. No raw HTML in the body is rendered
(react-markdown's default).

**Out of scope:** editing anything (the dashboard is read-only), opening
unreadable files, a link to the PR, putting the open task in the URL.

**Docs:** update `AGENTS.md`'s `web` note: the cards open the task dialog,
and what it shows.

Done when:

- Clicking a card, or focusing it and pressing Enter or Space, opens the
  dialog for that task, in both board layouts.
- The dialog fills almost the whole window, with the title, summary and
  rendered body in the wide column and the other fields in the narrow one;
  empty fields are left out; it stacks into one column on a narrow window.
- A related task opens in the same dialog.
- The X, a click outside and Escape close it, and focus returns to the
  card.
- Editing the task file while the dialog is open updates it live.
- Light and dark both look right, with theme tokens only.
- `yarn lint`, `yarn test` and the web's real type check
  (`npx tsc -p tsconfig.app.json --noEmit` in `packages/web`) pass.
