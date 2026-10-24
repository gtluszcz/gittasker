---
title: Watch projects per connection
version: 2
status: backlog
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
