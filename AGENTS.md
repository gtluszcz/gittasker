# AGENTS.md

Key facts for agents working in this repo. `README.md` covers the tech stack
and basic scripts; this file covers what the code alone won't tell you.

## What gittasker is

A read-only "Control Room" dashboard for **multi-agent workflows**. Each worker
agent runs in its own **git worktree**; git is the single source of truth for
both code and task state. The dashboard watches all worktrees and shows task
progress live.

Domain rules (from the original design doc; keep features consistent with
them):

- **Worktree discovery:** worktrees are found with `git worktree list`, so they
  can live anywhere on disk.
- **Tasks:** one file per task in `<worktree>/tasks/`. The filename may have any
  extension or none; the task id is the basename without extension
  (`tasks/task_001.md` → `task_001`). Agents write tasks as
  `tasks/<nanoid>.md` with frontmatter and a report; the `task-files` skill
  (`.claude/skills/task-files/SKILL.md`) has the rules. Read it before
  creating or editing a task file. Task files are never renamed.
- **Task file format versions** (`packages/filesystem/src/content.ts`): a new
  version is needed only when a feature must store something tasks don't hold
  yet. Only the user decides this: never add a version or change the format
  without the user's explicit permission.
- **State-as-logs:** agents write unique files rather than sharing one state
  file, so there are no merge conflicts; history lives in git commits.
- **Latest snapshot:** if the same task file exists in several worktrees, the
  dashboard shows the one with the **newest modification time**. (Not
  implemented yet: the web currently lists tasks per worktree.)
- **Relay model:** one agent per task. The next agent creates a worktree from
  the previous agent's branch and continues.

## Architecture

```
filesystem ──▶ server ──(websocket)──▶ web
                  ▲                     ▲
                  └──────── app ────────┘
```

- **`filesystem`**: pure Node. `Project` watches `<git-common-dir>/worktrees`
  and syncs `Worktree`s; each `Worktree` watches its `tasks/` folder; each
  `Task` watches its file. All three are typed `EventEmitter`s; `Project`
  re-emits `worktree.*` and `task.*` events. Call `unwatch()` to stop.
- **`server`**: Express + `ws` on one HTTP server. `startServer(options)`
  returns `{ port, close }`. `port: 0` picks a free port, and the returned
  `port` is the real one. `webRoot` is a built `web/dist/<target>` folder
  served statically at `/` (`undefined`: API only). Data
  flows over the websocket at `/ws`: a `snapshot` (the project and its
  worktrees) on connect, then one message per event. Besides the web files,
  HTTP has `/api/health` and `/api/projects` (below); any other page path
  (no file extension, not under `/api` or `/ws`) gets `index.html`, the SPA
  fallback in `app.ts`. **REST rule:** the live state of the watched project
  (worktrees, tasks) stays on the websocket. REST is for commands (writes)
  and for reading stored data, such as the project list.
- **Stored projects (`/api/projects`, `server/src/projectsRouter.ts`):**
  `POST { path }` adds a project (201; 200 with the stored one if its repo is
  already there; 400 if the path isn't an absolute folder inside a git repo),
  `GET` lists them, `GET /:id` gets one, `DELETE /:id` removes one (204);
  unknown ids are 404. Bodies are `ProjectRecordDto` (`{ id, path }`) and
  errors `ApiErrorDto` (`{ error }`), in `server/src/api.ts` (shared with
  `web`, so no Node imports). The id is `describeProject`'s, so every
  worktree and subfolder of a repo is one project. No update endpoint: a
  different path is a different project. Nothing watches the stored
  projects yet; the server still watches only `projectPath`.
- **Data folder (`dataDir`):** `server/src/dataStore.ts` keeps
  `<dataDir>/data.json`: `{ "projects": { "<id>": { "path": "…" } } }`.
  Other top-level keys are kept when it's rewritten. The folder and file are
  created on the first write; a missing file means no data. There's no
  cache: every request reads the file, so hand edits aren't lost. Writes are
  atomic (temp file + rename), and `update(change)` runs read → `change` →
  write one at a time on a promise chain, so concurrent requests don't lose
  changes; `change` must be synchronous (do slow work such as
  `describeProject` before `update`). A file that can't be parsed is a 500
  naming the problem (and logged) and is never overwritten. **Only one
  server per data folder:** the queue covers one process, and there's no
  file locking, so two servers on one folder can overwrite each other. The
  defaults keep them apart (Electron: `userData`; standalone:
  `~/.config/gittasker`).
- **The server's host interface:** `ServerOptions` (`server/src/server.ts`)
  is everything a host provides: `port`, `projectPath`, `webRoot` and
  `dataDir` (the folder for the server's own files, above). Each host has a
  thin entry file that builds the options, starts the server and reports on
  it; the server code is the same for both:
  - standalone, `server/src/index.ts`: options from env vars, logs to the
    console, stops on `SIGINT`;
  - Electron, `app/src/server.electron.ts`: runs in a `utilityProcess`, gets
    the options from `main.ts` as its first message and replies over
    `process.parentPort`. The messages are typed in `app/src/serverProcess.ts`.

  The `server` package never depends on Electron.
- **Project id:** `server/src/projectInfo.ts` derives the project's `id` (the
  first 12 hex chars of a SHA-256 of the git common dir's real path) and
  `name` (the repo folder's name) from `projectPath`. The id is the same
  across restarts and for every worktree and subfolder of the repo.
- **`server/src/messages.ts`**: the wire types (`ServerMessage`,
  `ProjectDto`, `TaskDto`, `WorktreeDto`). They're shared with `web`, so
  this file must not import anything Node-specific.
- **`web`**: React + Tailwind + TanStack Router (code-based routes in
  `web/src/router.ts`, browser history; pages in `web/src/pages/`, kept apart
  so React hot reload works). Routes: `/` (welcome, links to the server's
  project) and `/projects/$projectId` (dashboard; its loader awaits the
  store's `ready` and throws `notFound()` for another id). The websocket lives
  outside React in `web/src/projectStore.ts`: one store per page from
  `getProjectStore()`, which closes the previous copy on hot reload through
  `import.meta.hot.data`. It keeps a live copy of the project and worktrees
  and reconnects every second. The router gets the store once, as router
  context; loaders only use that store (never a new connection), and
  components read live state with `useProject` (`useSyncExternalStore` on the
  context's store). The page is always served by the
  server (in dev, Vite proxies `/ws` and `/api` to it), so it connects to `/ws`
  on its own host (`location.host`). Server + web are a complete app; never
  give the web its server address any other way. The web is built per host:
  `WEB_TARGET` (`browser` or `electron`, required by `vite.config.ts`) picks
  the output folder `dist/<target>` and, through `vite-plugin-ejs` in
  `index.html`, whether the browser preload is included.
- **`window.native`**: the web's one interface to features that differ
  between hosts. The type is `Native` in `web/src/native.ts` (types only, no
  Electron imports). Each host fills it in before the app runs: in Electron,
  `app/src/preload.electron.ts` exposes it with `contextBridge`; in a browser,
  `web/src/preload/browser.ts` assigns it (only the `browser` build loads it).
  The web never checks which host it runs in; it only uses `window.native`.
  To add a function, add it to `Native` and implement it in both preloads
  (Electron-only work goes through IPC from the preload to the main process).
- **`app`**: Electron, a thin wrapper: it starts the server and opens
  windows. The main process forks the server as a **utility process**
  (`utilityProcess.fork` of `dist/server.cjs`, in both `dev` and `start`),
  sends it the options (port from `SERVER_PORT`, default 3000; `webRoot`
  `web/dist/electron`; `dataDir` `app.getPath('userData')`), waits for its
  `ready` message, then opens a window at `http://localhost:<port>/`. It
  kills the server on `will-quit`, and logs it if the server exits on its
  own (no restart yet). If the server can't start, the app logs why and
  quits. In `dev` the window loads Vite instead
  (`RENDERER_URL`, port 5174). Every window gets the preload
  `dist/preload.electron.cjs`, bundled by esbuild next to `main.cjs`, which
  provides `window.native`. Everything else the web needs goes over the
  websocket or HTTP.

## Running

```bash
yarn workspace @monorepo/app dev          # Electron + Vite HMR + main rebuild/restart
yarn workspace @monorepo/app start        # production-like build, then Electron
yarn workspace @monorepo/server dev       # server alone (tsx watch), serves web/dist/browser
yarn workspace @monorepo/web dev:browser  # web with HMR in a browser, needs the server
yarn workspace @monorepo/web build:browser   # → web/dist/browser
yarn workspace @monorepo/web build:electron  # → web/dist/electron (the app's build does this)
```

- Ports: server 3000 (`SERVER_PORT` in app, `PORT` in server); Vite 5173 for
  `dev:browser` and 5174 for `dev:electron` (used by the app's `dev`), both
  with `--strictPort`. Check that the ones you need are free first. Vite's
  proxy targets `SERVER_PORT` (default 3000).
- The server alone serves the dashboard from `WEB_ROOT` (default
  `packages/web/dist/browser`); run `yarn workspace @monorepo/web
  build:browser` first.
- `PROJECT_PATH` sets the repo to watch (default: cwd; any subfolder of the repo
  works).
- `DATA_DIR` sets the standalone server's data folder (default
  `~/.config/gittasker`). In Electron it's `app.getPath('userData')`.

## Conventions

- **Imports:** non-relative only, through each package's own alias:
  `@monorepo/<pkg>/src/<file>` (relative imports are a lint warning). A new
  package needs the `paths` alias in its `tsconfig.json`. Use `node:` prefixes
  for Node built-ins and `import type` for type-only imports.
- **Types:** `type`, not `interface`. The exception is declaration merging (e.g.
  `ImportMetaEnv`, `Window` in `web/src/env.d.ts`), with an eslint-disable
  comment.
- **Strict tsconfig** (`packages/tsconfig/configs/base.json`):
  - `erasableSyntaxOnly`: no constructor parameter properties, no enums.
  - `exactOptionalPropertyTypes`: use `x: T | undefined`, not `x?: T`, when
    assigning `undefined`.
  - `noUncheckedIndexedAccess`: array/record indexing may be `undefined`.
  - `noPropertyAccessFromIndexSignature`: use `process.env['X']`, not
    `process.env.X`.
  - `lib` is ES2022, so no `toSorted` and friends.
- **Formatting** is Prettier via ESLint (no semicolons, single quotes, 80
  columns). Run `npx eslint . --fix` in a package after editing.
- **Tests:** `*.vi.test.ts`, run by Vitest. No tests exist yet; packages use
  `--passWithNoTests`.
- **New package checklist:** copy `package.json`, `tsconfig.json` and
  `vitest.config.ts` from a sibling (e.g. `filesystem`). Add `"types":
  ["node"]` + `@types/node` for Node code. Add it to the README structure list.
  Run `yarn install`.
- **Build tooling stays as inline `package.json` scripts** (CLI flags, script
  composition, env-var prefixes), not separate build-script files.
- **Commits:** the maintainer commits directly to `main`, with short
  imperative subjects. Commit only when asked.
- **Remote:** `origin` is the private GitHub repo `gtluszcz/gittasker`, with
  `main` as the default branch. Agents never push or open PRs unless told
  to; the maintainer pushes.

## Verify before finishing

```bash
yarn lint   # tsc + eslint in every package, plus root
yarn test
```

## Gotchas

- **Yarn 4 script shell:** `A=1 cmd1 && cmd2` sets `A` only for `cmd1`.
  `export` and `( … )` groups are not supported.
- **`tsx` runs packages without `"type": "module"` as CommonJS**, so top-level
  `await` fails there. `server/src/index.ts` uses `.then()` for that reason.
- **Electron bundles:** esbuild builds `packages/app/dist/main.cjs`,
  `preload.electron.cjs` and `server.cjs` (from `src/server.electron.ts`, via
  the `server=` entry name) in one `build:main`. `server.cjs` includes the
  `server` and `filesystem` sources, which is why Node never has to resolve
  the extensionless `@monorepo/*/src/...` imports at runtime. Only `electron`
  is external. Use `--watch=forever` under `concurrently`: plain `--watch`
  exits when stdin closes.
- **electronmon** restarts Electron only for files it counts as main-process
  files: those `main.cjs` `require`s, plus every command-line argument that
  resolves to a file. `server.cjs` is forked, not required, so `dev:electron`
  runs `electronmon . dist/server.cjs` (Electron ignores the extra argument).
  Any other change under `packages/app` (e.g. the preload) only reloads the
  windows. esbuild doesn't rewrite unchanged output, so a comment-only edit
  restarts nothing.
- **The Electron binary download** may not run during `yarn add`. If
  `node_modules/electron/path.txt` is missing, run
  `node node_modules/electron/install.js`.
- **Killing dev servers:** Vite runs as `node …/vite.js`, so
  `pkill -f 'vite --port'` won't match it. Kill by port
  (`lsof -tiTCP:<port> -sTCP:LISTEN`) and check the parent chain for leftover
  `yarn` processes.
- **Editors that save via rename-and-replace** break `fs.watch` on a file.
  `Task` re-arms its watcher on `rename` for this reason.
