---
title: Make repo-relative links in task bodies open the file
version: 5
type: feature
status: finished
updatedAt: 2026-10-25T16:29:25.359Z
summary: >-
  In Electron, repo-relative links in task bodies (`resolveRepoLink` in
  `packages/web/src/repoLink.ts`, `Markdown`'s `root` = the task's
  worktree) open the file in the default app through the new
  `window.native.openPath` (`null`, so plain text, in the browser). The
  main process (`packages/app/src/openPath.ts`, `checkOpenPath`) opens
  only existing regular, non-executable files outside a deny list of
  runnable types, inside a git worktree of a project stored in
  `data.json`. PR #23.
areas: [web, app]
related: [nqRRFuqXSmSP0G758agEL, ReocIPu3XYnBBNTCOlF5g]
pr: 23
---

## Definition

### Goal

Task bodies often link to files in the repo, such as
`[native.ts](packages/web/src/native.ts)`. Since task
`nqRRFuqXSmSP0G758agEL` these links are plain text, because nothing could
open them. In the Electron app, a click on one should open the file, so an
agent's report can be followed straight to the code.

### Context

- `packages/web/src/components/Markdown.tsx` renders task bodies. Absolute
  `http:`/`https:`/`mailto:` links open through
  `window.native.openExternal`; every other link is a plain `<span>`.
- The task dialog (`packages/web/src/components/TaskDialog.tsx`, `TaskMain`)
  renders the body with `<Markdown>`. The task it shows is a
  `ParsedProjectTask` (`packages/web/src/projectSelectors.ts`), which knows
  the worktree its copy came from; `WorktreeDto.path` is that worktree's
  absolute root.
- `window.native` (`packages/web/src/native.ts`, the preloads
  `packages/app/src/preload.electron.ts` and
  `packages/web/src/preload/browser.ts`, IPC channels in
  `packages/app/src/ipc.ts`, handlers in `packages/app/src/main.ts`) is the
  web's one interface to host features; `AGENTS.md`, "`window.native`",
  says how to add a function. The web never checks which host it runs in.
- Task `ReocIPu3XYnBBNTCOlF5g` (PR row → GitHub) runs in parallel and edits
  `TaskDialog.tsx`'s PR row, `ProjectDto` and the server. Keep your changes
  to `TaskDialog.tsx` to passing what `Markdown` needs.

### User's decisions

- **Where a link opens:** in Electron, the file in the system's default app
  ("Editor / default app"). The browser build can't open local files, so
  there these links stay plain text.
- **Which file:** the one in the worktree the shown copy of the task came
  from (the dialog's Worktree row), not always the main checkout.

### What to do

1. **`window.native.openPath`.** My default: `openPath: ((path: string) =>
   Promise<void>) | null` in `Native`, `null` in the browser preload, so
   the web renders plain text when it's `null` without checking the host.
   In Electron it goes over a new IPC channel to `main.ts`, which calls
   `shell.openPath` and rejects when that returns an error message.
2. **Safety in the main process** (my defaults; the page must not be able
   to run programs through this): resolve the path, and open it only if it
   is an existing **regular file** (no directories, no `.app` bundles)
   inside one of the project's worktrees, with no executable bit, and not
   a file macOS would run when opened (`.command`, `.tool`, `.sh`,
   `.terminal`, `.workflow`, `.pkg`, `.dmg`, `.app`, and similar). The main
   process doesn't know the worktrees today; the simplest sound check is
   yours to choose (e.g. the root passed from the page must be a git
   worktree root, `git rev-parse --show-toplevel`, and the file must be
   inside it after resolving symlinks). Record what you chose under
   Decisions.
3. **Links in `Markdown.tsx`.** `Markdown` gets the base folder (the task's
   worktree root) from the dialog. A link whose `href` is a relative path
   (not absolute, no protocol, not starting with `#` or `/`) resolves
   against that folder; a `#fragment` or `?query` is dropped (`file.ts#L10`
   opens `file.ts`). Paths that leave the folder (`../…`) stay plain text.
   When `openPath` is available, such links are `<a href>` links whose click
   calls it (prevent the default, log a rejection, as external links do);
   otherwise plain text, as today.
4. **Tests** (`*.vi.test.ts`) for the link resolution in the web (which
   hrefs count as repo-relative, the fragment, `../` escaping).

### Out of scope

- Opening files in the browser build, or on GitHub.
- Opening at a line number (`#L10`), choosing the editor.
- Links anywhere but task bodies.

### Docs

- `AGENTS.md`: the `window.native` bullet (`openPath`, what each host does,
  the main process's checks) and the task dialog's note on links. Change
  only those parts; the PR-row task edits other parts of `AGENTS.md`.

### Done when

- In the Electron app, clicking `[x](packages/web/src/native.ts)` in a
  task body opens that file from the task's worktree in the default app.
- In the browser build, the same link is plain text.
- The main process refuses directories, executables, files outside the
  worktree and missing files, and never opens a new app window.
- `yarn lint`, `yarn test` and the web's type check
  (`npx tsc -p tsconfig.app.json --noEmit` in `packages/web`) pass.

## Report

### Summary

Implemented: in Electron, repo-relative links in task bodies open the file
from the task's worktree in the default app through a new
`window.native.openPath`; in the browser build they stay plain text. The
main process checks every path (`packages/app/src/openPath.ts`). Merged
`origin/main` (PR #22, no conflicts); checks pass after the merge. PR #23.

### What was done

- `packages/web/src/repoLink.ts`: `resolveRepoLink(root, href)`, the
  absolute path for a repo-relative `href`, or `null` (scheme, `/`, `//`,
  `#`, `?`, empty, `../` escaping, the root itself, backslash, NUL,
  malformed `%` escape). Drops `#fragment`/`?query`, decodes `%` escapes,
  normalizes `.`/`..`/`//`. Tests in `repoLink.vi.test.ts`.
- `packages/web/src/components/Markdown.tsx`: new optional `root` prop;
  `linkTarget` picks `openExternal` (web URLs), `openPath` (repo paths, when
  `window.native.openPath` isn't `null` and a root is given) or plain text.
  Components are memoized per root.
- `packages/web/src/components/TaskDialog.tsx`: only
  `<Markdown root={task.worktreePath}>`.
- `window.native.openPath: ((path) => Promise<void>) | null`
  (`packages/web/src/native.ts`); `null` in
  `packages/web/src/preload/browser.ts`; the Electron preload invokes the
  new `IpcChannel.openPath` (`packages/app/src/ipc.ts`);
  `packages/app/src/main.ts` handles it with `checkOpenPath`, then
  `shell.openPath`, throwing on its error string.
- `packages/app/src/openPath.ts`: `checkOpenPath(path, dataDir)`, tested in
  `openPath.vi.test.ts` against real temp repos (a stored repo with a second
  worktree, an unstored repo, a nested repo, symlinks in and out, a folder,
  an executable, `.command` files, `.git/config`, no data file).
- `AGENTS.md`: the `window.native` bullet and the task dialog's note on
  links.

### Key findings

- `shell.openPath` resolves with an error message instead of rejecting.
- `path.extname('.command')` is `''`, hence `extensionOf` in `openPath.ts`.

### Decisions

- **Which files the main process opens** (stricter than the suggested
  "root is a git worktree root"): the page passes only the absolute path.
  The main process resolves symlinks (`realpath`; missing → refused),
  requires a regular file (`stat().isFile()`, so no folders or `.app`
  bundles), no executable bit (`mode & 0o111`), and an extension not in a
  deny list (scripts and their launchers incl. `.py`/`.jar`/`.scpt`,
  Terminal files, installers, disk images, profiles, bundles/plugins, link
  files such as `.webloc`/`.fileloc`, archives, other systems'
  executables; a dotfile like `.command` counts). Then `git rev-parse
  --show-toplevel` (`execFile`, cwd = the file's folder) must give a
  worktree that contains the real path, not inside `.git`, and the repo's
  `describeProject` id must be a project stored in `<userData>/data.json`
  (read with the server's `createDataStore`, read-only). So only files of
  stored projects' worktrees open.
- The file needn't be tracked by git: untracked and ignored files inside
  a worktree open too.
- Archives are refused (Archive Utility unpacks them on open), although
  that runs nothing; easy to relax.
- A repo link stays `<a href="relative/path">` with `target="_blank"`, like
  web links; the click is prevented. A middle-click only reaches
  `setWindowOpenHandler` (an `http://localhost/...` URL to the system
  browser, which the server answers with the SPA page, not the file).
- Known limit: a check-then-open race (the file swapped between the check
  and `shell.openPath`) isn't covered; the page can't cause it by itself.

### Follow-ups

- Not tried by clicking in the running Electron app (it would open files
  in the user's editor); the IPC path is covered by types and the bundle
  build, the checks by tests.
