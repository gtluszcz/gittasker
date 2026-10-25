---
title: Watch projects per connection
version: 4
status: finished
updatedAt: 2026-10-25T11:16:24.960Z
summary: >-
  The server watches a stored project only while a page is connected to
  `/ws?project=<id>` (one shared watcher per project, stopped when the last page
  leaves). The web keeps one store per project, and the welcome page is REST
  only.
areas: [app, server, web]
related: [QLirb9IupJz6brRLAf6Mk, iUxlXWSftsDZCSFO9udae]
pr: 8
---

Today the server watches exactly one project, set by `PROJECT_PATH` at
startup. Change this so the server watches a project only while a web page
is connected to it. Any stored project (`/api/projects`, `<dataDir>/data.json`)
can then be opened.

**Order:** start from a `main` that includes task `QLirb9IupJz6brRLAf6Mk`
(project CRUD endpoints, PR #7: `createDataStore`, `/api/projects`,
`api.ts`). Task `iUxlXWSftsDZCSFO9udae` (welcome page) comes after this one.

**`PROJECT_PATH` disappears (user's decision).**
- The server watches nothing at startup.
- `projectPath` leaves `ServerOptions` (`packages/server/src/server.ts`).
- `PROJECT_PATH` leaves both host entries: `packages/server/src/index.ts` and
  what `packages/app/src/main.ts` passes to the server process.
- Projects are added only through `/api/projects`.
- Update every mention in `AGENTS.md` and `README.md`.

**Server: one watcher per project, shared by its connections.**

- The web connects to `/ws?project=<id>`. The server looks up the id in the
  data store to get the path.
  - **Unknown id:** close the socket with code `4404` and a short reason.
  - **No `project` parameter:** close it with a 4xxx code of your choice.
  - **Watcher can't start** (e.g. the stored path no longer exists): close
    with a 4xxx code and a reason the web can show.
  - Name the codes once, in a file shared with `web` (e.g. in
    `messages.ts`).
- **A registry** (e.g. `packages/server/src/projectRegistry.ts`) maps
  `id → { project: Project, connections }`:
  - `acquire(id, path)` creates the `Project` (filesystem watcher) on first
    use and counts the connection.
  - `release(id)` uncounts it.
  - **When the count reaches 0, `unwatch()` immediately (user's decision:
    no grace period).** A page reload therefore tears the watcher down and
    builds it again; that's accepted.
  - Log one line when a project starts and stops being watched, so the
    behaviour can be checked.
- Each connection gets its project's snapshot first, then only that
  project's events. Broadcasting is per project, not to every client.
- The snapshot keeps its `project` (`ProjectDto`: id and name from
  `describeProject` on the stored path), so the dashboard can show the name.
- Server shutdown (`close()`) unwatches everything.

**Web: one store per project id.**

- `packages/web/src/projectStore.ts` keeps a registry of stores keyed by id:
  - `get(id)` returns the existing store for that id or creates one, which
    connects to `/ws?project=<id>`.
  - `release(id)` closes that store's socket and drops it.
  - Keep the `import.meta.hot.data` handling: a hot update closes the
    previous module copy's stores.
- `ready` rejects when the server closes with `4404` (or the other 4xxx
  codes), and the store doesn't reconnect after those codes. Normal drops
  still reconnect every second, as today.
- **Router context:** replace `projectStore` with the store registry.
  - **The project route's loader:** `context.projectStores.get(params.projectId)`,
    then await `ready`. On `4404`, `throw notFound()`. On the other codes, show
    the reason.
  - **`onLeave`:** call `release(projectId)`, so leaving a project closes its
    socket and the server stops watching it.
  - **Components:** read live state with `useSyncExternalStore` on the route's
    store, as today.
- **Welcome page: REST only (user's decision).** It opens no websocket. For
  now it lists `/api/projects` with plain `fetch` (task `iUxl…` brings
  TanStack Query and adding projects) and links each one to
  `/projects/<id>`. Keep it minimal.

**Out of scope:**
- A grace period.
- Live updates of the project list.
- Reacting to a project being deleted while someone is connected (list it
  under Follow-ups).
- Electron opening a project from the command line.
- Tests: the user said "no tests for now". Keep the existing ones passing,
  adjusting them where the store's shape changes.

**Docs:** update `AGENTS.md`:
- the `server` notes: the registry, `/ws?project=`, the close codes, no
  `PROJECT_PATH`,
- the `web` notes: the store registry, the loader/`onLeave` wiring, the
  REST-only welcome page,
- Running: how to add this repo in dev with `curl`, since a fresh data
  folder starts empty.

Done when:

- The server starts without any project. After adding two repos with `curl`,
  both open live dashboards at `/projects/<id>`, also in two tabs at once.
- The server logs show:
  - two tabs on the same project share one watcher,
  - leaving the project (navigating to `/` or closing the tab) stops
    watching it at once.
- An unknown id shows "Project not found" and doesn't reconnect.
- The welcome page opens no websocket. A project page opens exactly one,
  also when navigating between projects and back to `/`.
- `app start` and `app dev` work with no `PROJECT_PATH`.
- `yarn lint`, `yarn test` and the web's real type check
  (`npx tsc -p tsconfig.app.json --noEmit` in `packages/web`) pass.

## Report

### Summary

Done. The server starts with no project and watches a stored project only
while a page is connected to `/ws?project=<id>`, with one watcher per
project shared by its connections and stopped as soon as the last one
leaves. The web keeps one store per project id, and the welcome page lists
`/api/projects` over REST and opens no websocket. Checked in headless Chrome
(server build and Vite dev) and in the Electron app (`start` and `dev`).

### What was done

- `PROJECT_PATH`/`projectPath` removed from `ServerOptions`
  (`packages/server/src/server.ts`), `packages/server/src/index.ts` and
  `packages/app/src/main.ts`.
- `packages/server/src/messages.ts`: `CloseCode` (`4400` no `project`
  parameter, `4404` unknown id, `4500` can't watch) and `isFinalCloseCode`,
  shared with the web.
- `packages/server/src/projectRegistry.ts` (new): `acquire(id, path,
  client)` starts the `Project` on first use and returns the snapshot;
  `release(id, client)` stops it at once when the last client leaves;
  `closeAll()`. Events go only to that project's clients. Logs `Watching
  project <id> at <path>` / `Stopped watching project <id>`.
- `packages/server/src/websocket.ts`: reads `?project=`, looks it up in the
  data store, closes with a `CloseCode` on failure, otherwise acquires and
  sends the snapshot; releases on socket close. `server.ts` creates the
  data store once and passes it to `createApp` and the websocket; `close()`
  stops every watcher and terminates open sockets.
- `packages/web/src/projectStore.ts`: `ProjectStoreError`, a `failed`
  status and `error` in the state; `ready` rejects and the store stops
  reconnecting after a `CloseCode`. `createProjectStores()` / the page's
  `projectStores` registry (`get`, `release`, `releaseAllExcept`,
  `releaseAll`), closed on hot reload through `import.meta.hot.data`.
- `packages/web/src/router.ts`: context is `{ projectStores }`. The project
  route's loader gets the store, awaits `ready` (`4404` → `notFound()`,
  other codes → `pages/ProjectError.tsx`) and returns `{ store }`.
  `onEnter`/`onStay` → `releaseAllExcept(id)`, `onLeave` → `releaseAll()`,
  `preload: false`, `gcTime: 0`. `pagehide` releases all stores; a
  back/forward-cache `pageshow` calls `router.invalidate()`.
- `useProject` reads the loader's store; `Dashboard` shows not found / the
  error after a later failure. `Welcome` lists `/api/projects` with `fetch`.
- `projectStore.vi.test.ts`: the fake socket's `drop()` now passes a close
  event (code 1006), since `onclose` reads the code.
- `AGENTS.md`: server (registry, `/ws?project=`, close codes, no
  `PROJECT_PATH`), web (store registry, loader/lifecycle wiring, REST-only
  welcome page) and Running (adding a project with `curl`). `README.md` had
  no mentions.

### Key findings

- **TanStack Router (1.170) runs `onEnter`/`onStay`/`onLeave` per route id,
  not per match** (`runRouteLifecycle` in `router-core/dist/esm/router.js`).
  `/projects/a` → `/projects/b` is `onStay` with b's params, so an
  `onLeave`-only `release(projectId)` (as the task suggested) leaves a's
  socket open. Seen in headless Chrome before the fix.
- **Chrome's back/forward cache keeps a page's websockets open**: a
  full-page navigation away (typing `/` in the address bar) didn't stop the
  watcher until the tab was closed. Fixed with `pagehide`/`pageshow`.
- `defaultPreload: 'intent'` would run the project loader on hovering a
  welcome-page link, opening a socket that no lifecycle hook closes; hence
  `preload: false` on that route.

### Decisions

- `acquire`/`release` take a `client` callback besides the id, so the
  registry both counts connections (the client set's size) and broadcasts
  per project; no per-socket listeners on `Project` (no `MaxListeners`
  warnings with many tabs).
- Close codes: `4400`, `4404`, `4500` (a `4xxx` mirror of HTTP 400/404/500).
  Close reasons are cut to 123 bytes (the websocket limit).
- `describeProject` runs before `new Project`, so a missing folder fails
  with git's error before any watcher starts. The snapshot's `ProjectDto`
  uses the stored id and `describeProject`'s name.
- The loader returns the store and `useProject` reads it from loader data
  (not `get(id)` during render, which could recreate a released store).
- Welcome page links show each project's path (the list has no names).

### How it was tested

All with temporary data folders in the scratchpad, never the real
`~/.config/gittasker` or `userData`; ports 3000 and 5174 were taken, so
3100/3101 and 5173/5175 were used. Projects: this worktree, a temporary
`git init` repo, and a third repo deleted after adding it.

- **Headless Chrome over CDP** (a throwaway script counting each tab's
  websockets, plus the server log), against the server's browser build and
  against `web dev:browser` (Vite, StrictMode):
  - welcome page: 0 project sockets, also after hovering every link;
  - tab A opens project 1 → `Watching project 2a7b…`; tab B opens the same
    project → one socket each, no second `Watching` line;
  - A goes project 1 → project 2 → project 1 → `/` in-app: always exactly
    one socket, each switch closes the old one (`Stopped watching 7285…`
    when A leaves project 2);
  - closing B (project 1's last connection) → `Stopped watching 2a7b…` at
    once; a reload stops and restarts the watcher (accepted);
  - full-page navigation to `/` stops the watcher (back/forward cache fix),
    and `history.back()` to the dashboard reconnects and shows live data;
  - `/projects/nope` → "Project not found.", one socket closed with `4404`,
    no reconnect after 3 s more;
  - the deleted repo → "Can't open this project. Can't watch <path>…";
  - Vite dev: a hot update of `projectStore.ts` triggers a page reload,
    and the watcher stops and restarts once per update.
- **Electron**: `app build` then `electron .` (= `app start`), and
  `web dev:electron`-equivalent Vite on 5175 + `electronmon . dist/server.cjs`
  with `RENDERER_URL` (= `app dev`; its fixed port 5174 was taken), both
  with `SERVER_PORT=3101 --user-data-dir=<tmp>` (Electron's `userData`
  follows that switch; `data.json` landed there). The app starts with no
  projects; after two `curl` adds, the window (driven over CDP) showed the
  list, opened both dashboards in-app with one socket at a time, and showed
  "Project not found" for an unknown id. Server logs came through the
  utility process as expected.
- A Node websocket client: no parameter → `4400`, unknown id → `4404`;
  `SIGINT` with a socket open logs `Stopped watching`, closes the socket and
  exits.
- `yarn lint --force` (after deleting the eslint caches), `yarn test`, and
  `npx tsc -p tsconfig.app.json --noEmit` / `tsconfig.config.json` in
  `packages/web` pass.

### Follow-ups

- Deleting a project (`DELETE /api/projects/:id`) doesn't disconnect pages
  watching it; the watcher runs until they leave (out of scope here).
- If a stored project's folder disappears while it's watched, nothing
  tells the page; `Project` keeps its (now dead) watchers.
- A loader whose navigation is superseded while it waits for `ready` keeps
  awaiting a promise that never settles after its store is released
  (harmless, but `close()` could reject `ready`).
- The welcome page shows paths only: `ProjectRecordDto` has no name. Task
  `iUxlXWSftsDZCSFO9udae` could add one.
