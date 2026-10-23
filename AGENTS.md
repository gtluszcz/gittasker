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
- **`server`**: Express + `ws` on one HTTP server. `startServer({ port,
  projectPath, webRoot })` returns `{ port, close }`. `port: 0` picks a free
  port, and the returned `port` is the real one. `webRoot` is a built
  `web/dist` folder served statically at `/` (`undefined`: API only). Data
  flows over the websocket at `/ws`: a `snapshot` on connect, then one message
  per event. Besides the web files, HTTP has only `/api/health`. Add REST
  endpoints only for commands (writes), not reads.
- **`server/src/messages.ts`**: the wire types (`ServerMessage`, `TaskDto`,
  `WorktreeDto`). They're shared with `web`, so this file must not import
  anything Node-specific.
- **`web`**: React + Tailwind. `useProject` keeps a live copy of the state from
  the websocket and reconnects every second. The page is always served by the
  server (in dev, Vite proxies `/ws` and `/api` to it), so it connects to `/ws`
  on its own host (`location.host`). Server + web are a complete app; never
  give the web its server address any other way.
- **`app`**: Electron, a thin wrapper. The main process runs the server
  **in-process** (port from `SERVER_PORT`, default 3000) with `webRoot`
  pointing at `web/dist`, and opens a window at `http://localhost:<port>/`. In
  `dev` the window loads Vite instead (`RENDERER_URL`). There's no preload:
  everything the web needs goes over the websocket or HTTP.

## Running

```bash
yarn workspace @monorepo/app dev     # Electron + Vite HMR + main rebuild/restart
yarn workspace @monorepo/app start   # production-like build, then Electron
yarn workspace @monorepo/server dev  # server alone (tsx watch), serves web/dist
yarn workspace @monorepo/web dev     # web with HMR in a browser, needs the server
```

- Ports: server 3000 (`SERVER_PORT` in app, `PORT` in server), Vite 5173
  (fixed with `--strictPort` in the app's `dev`). Check that both are free
  first. Vite's proxy targets `SERVER_PORT` (default 3000).
- The server alone serves the dashboard from `WEB_ROOT` (default
  `packages/web/dist`); run `yarn workspace @monorepo/web build` first.
- `PROJECT_PATH` sets the repo to watch (default: cwd; any subfolder of the repo
  works).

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
- **Electron main** is bundled by esbuild into
  `packages/app/dist/main.cjs`. The bundle includes the `server` and `filesystem`
  sources, which is why Node never has to resolve the extensionless
  `@monorepo/*/src/...` imports at runtime. Only `electron` is external. Use
  `--watch=forever` under `concurrently`: plain `--watch` exits when stdin
  closes.
- **The Electron binary download** may not run during `yarn add`. If
  `node_modules/electron/path.txt` is missing, run
  `node node_modules/electron/install.js`.
- **Killing dev servers:** Vite runs as `node …/vite.js`, so
  `pkill -f 'vite --port'` won't match it. Kill by port
  (`lsof -tiTCP:<port> -sTCP:LISTEN`) and check the parent chain for leftover
  `yarn` processes.
- **Editors that save via rename-and-replace** break `fs.watch` on a file.
  `Task` re-arms its watcher on `rename` for this reason.
