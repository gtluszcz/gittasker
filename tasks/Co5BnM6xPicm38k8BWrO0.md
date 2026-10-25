---
title: Open a task's details in a dialog from its card
version: 4
status: finished
updatedAt: 2026-10-25T12:24:16.063Z
summary: >-
  Every task card is now a button that opens a native modal <dialog>
  (web/src/components/TaskDialog.tsx) with the live task: title, summary
  and the body rendered by react-markdown + remark-gfm in the wide column,
  status, id, worktree, file, updated, areas, clickable related tasks, PR
  and version in the narrow one. The X, a backdrop click and Escape close
  it, and the focus goes back to the card. Adds the Xmark icon, a
  `backdrop` color token, web/src/taskStatus.ts and selectBoardTasksById.
areas: [web]
related: [DoRZimJcK0L0y2FVX317e, jBf6xnMJ9tkm9W09dcyTI]
pr: 17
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

## Report

### Summary

Done. Clicking a task card (or pressing Enter or Space on it), in both
layouts, opens a near full-screen modal with the live task: title, summary
and Markdown body on the left, every other field on the right. Checked in
headless Chrome over CDP, in light, dark and at 600px wide.

### What was done

- `packages/web/src/components/TaskDialog.tsx` (new): a native `<dialog>`
  opened with `showModal()`, `fixed inset-6`, rounded, `bg-grouped-secondary`
  with a `bg-grouped` narrow column (`md:w-80`). Under `md` the columns stack
  and the whole dialog scrolls; above it each column scrolls on its own.
  The X (`aria-label="Close"`), a backdrop click (only when the press also
  started on the backdrop, so a text selection dragged out doesn't close
  it) and Escape close it. Empty summary, areas, related and PR rows are
  left out. Related tasks show title and id and open in the same dialog;
  ids not on the board are plain text.
- `packages/web/src/components/Markdown.tsx` (new): `react-markdown` with
  `remark-gfm`; links get `target="_blank" rel="noreferrer"`. Styled by a
  new `.markdown` block in `packages/web/src/index.css` (headings, lists,
  task lists, code, inline code, links, tables, blockquotes, rules), with
  theme variables only.
- `packages/web/src/components/icons/Xmark.tsx` (new): hand-drawn cross.
- `packages/web/src/pages/Dashboard.tsx`: `TaskCard` is now one
  `<button data-task-card={id}>` inside the `<li>` (hover and pressed tints
  as a `before:` overlay, inset focus ring because the horizontal columns
  clip overflow). `TaskMeta` is a `<span>` now (a `<p>` isn't allowed in a
  button). The dashboard keeps `{ id, openedFrom }` in `useState` and
  passes `onOpenTask` down through `Board` and both column components.
- `packages/web/src/taskStatus.ts` (new): `statusLabel` and `statusDot`,
  moved out of `Dashboard.tsx` so the dialog can use them too.
- `packages/web/src/projectSelectors.ts`: `selectBoardTasksById` (a memoized
  `Map` of the board's parsed tasks).
- `packages/web/src/index.css`: new `backdrop` color token (light 35%, dark
  60% black) and `:root:has(dialog[open]) { overflow: hidden }`, so the
  page doesn't scroll behind the dialog.
- `packages/web/package.json`: added `react-markdown` ^10.1.0 and
  `remark-gfm` ^4.0.1.
- `AGENTS.md`: the `web` note describes the task dialog, the new selector,
  `taskStatus.ts`, the `Xmark` icon and the `backdrop` token.

### Key findings

- With no other target, `showModal()` focuses the first focusable element,
  and in Chrome that is the scrolling column (scroll containers can take
  focus), which then gets a ring around the whole column. So the dialog
  focuses its title instead (`tabIndex={-1}`), on open and after switching
  to a related task.
- Safari doesn't focus a button on click, so the dialog's own focus
  restore would fall back to `<body>`. On close, the dashboard focuses the
  card that opened it again, found by `data-task-card` (it may have
  remounted in another column).
- Checked over CDP: card click, Enter on a focused card, related task
  switch (focus goes to the new title), Escape, the X and a backdrop click
  all work, and focus returns to the card. A click inside doesn't close it.
  Appending a line to the open task's file showed up in the dialog within
  about a second.

### Decisions

- Prop drilling `onOpenTask` instead of a context: it's only one level
  through `Board` and the column props, and pages only export components
  (React hot reload).
- Added a `backdrop` theme token rather than a raw `bg-black/40`, to stay
  inside the "theme tokens only" rule.
- Title styling: 2xl bold; summary 17px `label-secondary`; the body sits
  under a separator line.

### Follow-ups

- Links in task bodies open with `target="_blank"`. In Electron that opens a
  new app window, not the system browser. A `setWindowOpenHandler` in
  `app/src/main.ts` that sends them to `shell.openExternal` would fix it.
  Relative links (e.g. to repo files) lead nowhere useful.
- The PR row could link to GitHub once the web knows the repo URL (out of
  scope here).
