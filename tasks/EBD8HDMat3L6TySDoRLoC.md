---
title: Make repo-relative links in task bodies open the file
version: 5
type: feature
status: backlog
updatedAt: 2026-10-25T16:23:18.638Z
summary: >-
  In the Electron app, a repo-relative link in a task body (e.g.
  `packages/web/src/native.ts`) opens that file, from the worktree the
  task's copy came from, in the system's default app, through a new
  `window.native.openPath`. The browser build keeps these links as plain
  text. The main process opens only regular files inside a known worktree
  and never runs anything.
areas: [web, app]
related: [nqRRFuqXSmSP0G758agEL, ReocIPu3XYnBBNTCOlF5g]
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
