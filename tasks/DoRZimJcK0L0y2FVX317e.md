---
title: Show tasks as one kanban board, and restyle the welcome page
version: 4
status: finished
updatedAt: 2026-10-25T11:16:24.960Z
summary: >-
  The project page is one kanban board for the whole project (each task once,
  its latest copy), and every page uses Apple's system colors as theme tokens,
  light and dark. The welcome page got a remove button.
areas: [web]
related: [iUxlXWSftsDZCSFO9udae]
pr: 10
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

## Report

### Summary

Done. The project page is one kanban board for the whole project (each task
once, from its newest copy), and every page, including the welcome page with
its new remove button, uses Apple's system colors in light and dark mode.

### What was done

- `reselect` added to `packages/web`.
- `packages/web/src/projectSelectors.ts`: `selectProjectTasks` (dedup across
  worktrees: newest `lastModified` wins even if broken; ties go to the
  worktree path that sorts first; keeps `worktreePath`) and `selectBoard`
  (five columns in `TASK_STATUSES` order, newest first, then by id; broken
  files apart). Both memoized on `state.worktrees`.
- `packages/web/src/useProject.ts`: `useProjectSelector(selector)`;
  `useProject` is now that with the identity selector.
- `packages/web/src/pages/Dashboard.tsx`: the board. Header (back link,
  project name, connection dot + label), error line, "Unreadable task files"
  strip, five columns (dot accent, uppercase label, count) that scroll
  sideways below ~1400px, wide rounded cards (title, monospace id, worktree
  folder name with the full path on hover; cancelled cards struck through in
  `label-tertiary`).
- `packages/web/src/index.css`: theme tokens (`@theme` + a dark override of
  the same variables), system font stack, `color-scheme: light dark`, body
  background.
- `packages/web/src/pages/Welcome.tsx`: centered (`max-w-md`) inset grouped
  list; rows open the project; trailing "Remove" button (sibling of the
  link) with `window.confirm`; "Add project…" as the last row; add/remove
  errors as red footers; loading/error/empty states as rows.
- `packages/web/src/projectsQuery.ts`: `removeProject(id)` (`DELETE`),
  a `send` helper that `request` now uses (204 has no JSON body), and
  `folderName` (shared with the board).
- `packages/web/src/pages/MessagePage.tsx` (new) + `NotFound.tsx`,
  `Pending.tsx`, `ProjectError.tsx`: same tokens, a small centered card.
- `AGENTS.md`: Latest snapshot bullet (implemented), `web` note (selectors,
  `useProjectSelector`, the board, theme tokens, remove).

### Key findings

- Checked in a throwaway repo with two worktrees sharing a task file
  (standalone server on 3100, temp `DATA_DIR`, headless Chrome over CDP with
  emulated `prefers-color-scheme`): the newest copy shows once; touching the
  older copy moved its card from In progress to To do live within ~1.5s
  without a navigation; a newest copy with a bad status went to the broken
  strip although the older copy parses. Remove asked, removed the row, stayed
  on `/`, and left the repo's `.git` intact. Add with a bad path showed the
  server's error; with a good one the row appeared. Electron (`SERVER_PORT=3101`,
  `--user-data-dir` in a temp folder) renders the same in both schemes.
- Tailwind v4 utilities read `var(--color-…)`, so overriding the variables
  under `@media (prefers-color-scheme: dark) { :root { … } }` is enough; no
  `dark:` variants are needed anywhere.

### Decisions

- Colors (Apple's published iOS values, light / dark):
  `systemGroupedBackground` #F2F2F7 / #000000 (`grouped`),
  `secondarySystemGroupedBackground` #FFFFFF / #1C1C1E (`grouped-secondary`),
  `tertiarySystemGroupedBackground` #F2F2F7 / #2C2C2E, `label` #000 / #FFF,
  `secondaryLabel` rgba(60,60,67,.6) / rgba(235,235,245,.6),
  `tertiaryLabel` rgba(60,60,67,.3) / rgba(235,235,245,.3),
  `separator` rgba(60,60,67,.29) / rgba(84,84,88,.6),
  `systemFill` / `tertiarySystemFill` for hover.
- Column accents: Backlog `systemGray` #8E8E93, To do `systemBlue`
  #007AFF / #0A84FF, In progress `systemOrange` #FF9500 / #FF9F0A, Finished
  `systemGreen` #34C759 / #30D158, Cancelled `systemRed` #FF3B30 / #FF453A.
  Connection dot: green open, orange connecting/retrying, red failed.
- Statuses are listed again in the web (`TASK_STATUSES`) since
  `filesystem/src/content.ts` is Node code; `TaskStatusDto` keeps them in
  sync at the type level.
- Added a small "‹ Projects" back link on the board (iOS-style), since the
  welcome page is now where projects are chosen.
- Dedup tie-break and string sorts use code-unit order, not
  `localeCompare`, so the winner doesn't depend on the locale.
- Columns are `w-64` minimum and grow to fill; below that the board scrolls
  sideways (no wrapping).
- Remove's error is shown under the list; on settle (success or failure) the
  list is refetched.

### Follow-ups

- Pages open on a project that gets removed stay connected (known, out of
  scope).
- `index.html`'s `<title>` is still "web".
- No tests cover the selectors (user: no tests for now); they are pure and
  easy to test later.
