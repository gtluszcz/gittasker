---
title: Show tasks as one kanban board, and restyle the welcome page
version: 2
status: backlog
---

The first real UI task. The project page (`/projects/$projectId`,
`packages/web/src/pages/Dashboard.tsx`) lists tasks per worktree today. Replace
that with **one kanban board for the whole project**: every task appears once,
in a column for its status.

**Order:** start from a `main` that includes task `iUxlXWSftsDZCSFO9udae` (the
welcome page with TanStack Query, PR #9). It changes `package.json`, `router.ts`
and `AGENTS.md` too.

**1. A deduplicating selector (user's request: "like a reselect selector").**

- Add `reselect` (approved) and build the selector with `createSelector`.
- Input: the project store's state (`ProjectState` in
  `packages/web/src/projectStore.ts`; `worktrees` is immutable and keeps its
  reference until it changes, so memoizing on it works).
- Output: one entry per task id across all worktrees. This implements the
  "Latest snapshot" rule in `AGENTS.md`: **the copy with the newest
  `lastModified` wins, always (user's decision)**, even when that copy's file
  can't be parsed and an older copy can. Break ties deterministically, e.g. by
  worktree path. Keep which worktree the winning copy came from.
- The selector belongs to the project view (user's words: it "should live
  inside a project view"). Put it in its own module next to the store, e.g.
  `packages/web/src/projectSelectors.ts`, and use it from the dashboard through
  `useProject` / `useSyncExternalStore` (or a small hook over it). It must
  return the same reference while `worktrees` is unchanged, so React doesn't
  re-render or loop.
- Grouping by status (and sorting within a column) can be a second selector
  built on the first.
- Once this lands, update the "Latest snapshot" bullet in `AGENTS.md`: it's
  implemented now.

**2. The board (user's request).**

- **No split by worktree (user, explicitly): "I no longer want to see a split
  for worktrees, just one kanban board."** Remove the per-worktree list; no
  worktree headings, groups or sections. A card may name the worktree its copy
  came from as a small muted label, nothing more.
- **One column per status**, in this order: Backlog, To do, In progress,
  Finished, Cancelled (`STATUSES` in `packages/filesystem/src/content.ts`;
  `TaskStatusDto` in `server/src/messages.ts`). Show every column even when
  it's empty, with its task count in the header.
- Inside a column, newest first (`lastModified`).
- **Tasks are wide rounded cards** (user's words): each card fills its column's
  width. Show the title and the id (small, monospace). Cancelled cards look
  inactive (muted or struck through, as today).
- **Broken task files** (`content.ok === false`) have no status: show them as
  error cards in a strip above the board, with the id and the error, so they
  don't disappear.
- Keep the page header (project name, connection status) and the connection
  error line from today's dashboard.
- Five columns don't fit a narrow window: let the board scroll horizontally,
  or wrap, rather than squeezing cards.

**3. Look: Apple's system colors (user's request: "similar to the List
component", a light gray background).**

- Think of iOS's inset grouped `List`: a light gray grouped background
  (`systemGroupedBackground`, `#F2F2F7`), white cards
  (`secondarySystemGroupedBackground`) with rounded corners (about 10–12px), no
  heavy borders, the system font stack (`-apple-system`, `system-ui`, …), and
  `label` / `secondaryLabel` text colors.
- Give each status column an accent from Apple's system colors, e.g. Backlog
  `systemGray`, To do `systemBlue`, In progress `systemOrange`, Finished
  `systemGreen`, Cancelled `systemRed` (or gray). Use the accent for the
  column's header or dot, not for whole cards. Use Apple's published values;
  record the mapping under Decisions.
- **Light and dark (user's decision):** follow `prefers-color-scheme`, with
  Apple's dark variants (e.g. grouped background `#000000`, cards `#1C1C1E`,
  `systemBlue` `#0A84FF`). Define the colors once as Tailwind v4 theme tokens
  (`@theme` in `packages/web/src/index.css`) with the dark values overriding
  them, so components use names like `bg-grouped` and not raw hex. Every page
  uses them (see 4), including the not-found, error and pending pages.

**4. The welcome page in the same look (user's request: "a cohesive UI on the
welcome page as well").**

- Same colors and tokens as the board, light and dark.
- **A small, centered list of projects to choose from**: a narrow column in
  the middle of the page, styled as one inset grouped list (one rounded white
  group, rows separated by thin separators, as in iOS `List`), not separate
  boxed links. Each row shows the project name and its path (smaller,
  `secondaryLabel`) and opens `/projects/<id>`.
- **A button to add a project**: the existing "Add project" flow from task
  `iUxlXWSftsDZCSFO9udae` (`window.native.pickFolder()` and the mutation),
  restyled. The server's error still shows near it.
- **A button to remove a project from the list** (new): one per row, e.g. a
  small trailing button. It calls `DELETE /api/projects/:id` (already on the
  server, 204; see `AGENTS.md`) through a TanStack Query mutation in
  `projectsQuery.ts`, then invalidates the list. Ask for confirmation first
  (`window.confirm` is fine), and make clear that it only removes the project
  from the list; nothing on disk changes. Clicking remove must not also open
  the project. Show an error if the request fails.
- Keep the loading, error and empty states, restyled.
- The welcome page stays REST only (no websocket), also on hover.

**Out of scope:** disconnecting pages that are open on a project when it's
removed (a known follow-up), drag and drop or any editing (the dashboard is read-only),
filters and search, a task detail view, showing the description, and grouping
by worktree. No new tests (the user has said "no tests for now"); keep the
existing ones passing.

**Docs:** in `AGENTS.md`, the `web` note (the selectors module, the board,
the theme tokens, removing projects) and the "Latest snapshot" bullet.

Done when:

- A project with the same task in several worktrees shows it once, from the
  copy with the newest modification time. Editing an older copy so that it
  becomes the newest moves the card live, without a reload.
- The board shows five status columns and no worktree split.
- Broken task files show as error cards above the board.
- It looks like Apple's grouped lists in light and in dark mode (check both,
  e.g. with the browser's emulated `prefers-color-scheme`), in the browser and
  in Electron.
- The welcome page shows a small centered grouped list in the same look, in
  light and dark. Adding still works. Removing asks first, removes the row
  and leaves the repo untouched, and doesn't open the project.
- `yarn lint`, `yarn test` and the web's real type check
  (`npx tsc -p tsconfig.app.json --noEmit` in `packages/web`) pass.
