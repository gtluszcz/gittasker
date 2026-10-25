---
title: Route the web with TanStack Router
version: 4
status: finished
updatedAt: 2026-10-25T11:16:24.960Z
summary: >-
  The web is routed with TanStack Router: `/` (welcome) and
  `/projects/$projectId` (dashboard). The server sends a project DTO and answers
  page paths with index.html.
areas: [server, web]
related: [afyoWqYxo1mYX5mSPOW0V, DjMmzB1LTir1i0YTRgKee]
pr: 5
---

Restructure the web around TanStack Router with two routes:

- `/`: the welcome page.
- `/projects/$projectId`: the project dashboard (what `App.tsx` shows today).

**Order:** do this after task `afyoWqYxo1mYX5mSPOW0V` (the websocket store,
PR #3), which this builds on, and after `DjMmzB1LTir1i0YTRgKee`
(`window.native` and the per-target web builds), which changes the web's
scripts, `index.html` and where the server finds the built web. Start from a
`main` that includes both.

This is groundwork for opening several projects later (recent projects, one
project per window, a `gittasker` command). Those are out of scope; the
server still watches exactly one project.

- **Project id (user's decision):** a short, stable id the server derives from
  the repo's git common dir, e.g. the first characters of a hash of its
  absolute path. It must be URL-safe and stay the same across restarts and
  for every worktree and subfolder of the same repo. Add a project DTO
  (`id`, plus a display name such as the repo folder's name) to the websocket
  `snapshot` in `packages/server/src/messages.ts`, and keep it in the web's
  project store state.
- **Router setup:** code-based routes are fine for two pages; if you choose
  file-based routing with the Vite plugin, say why under Decisions. Use
  browser history (real paths, not `#/`). Create the router once at module
  level, outside React.
- **The connection and the router (agreed with the user):** the websocket must
  stay outside React's lifecycle, as the store from
  `afyoWqYxo1mYX5mSPOW0V` does. Wire it into the router like this:
  - Pass the store to the router as **router context**
    (`createRootRouteWithContext` + `createRouter({ context })`), instead of
    components calling the module-level `getProjectStore()`. Keep the store's
    hot-reload handling working wherever it is now created.
  - Give the store a way to wait for its first snapshot (e.g. a `ready`
    promise).
  - The project route's `loader` (or `beforeLoad`) takes the store from the
    context and waits for the first snapshot, so the dashboard never renders
    empty before data arrives; show a pending component meanwhile. If the
    snapshot's project id isn't `$projectId`, `throw notFound()` and show a
    "project not found" message with a link back to `/`.
  - Loaders can run more than once (revisits, revalidation, preloading on
    hover), so they only get the existing store; they never open a new
    connection.
  - Components still read live state with `useSyncExternalStore` (through
    `useProject`); loader data is only the hand-over, not the source of
    updates.
  - Closing a project's connection when leaving its route (the route's
    `onLeave` hook) only matters once there are several projects; don't build
    it now, but keep the store's shape open to one store per project id.
- **Welcome page (`/`):** a simple page that names the app and links to the
  server's project at `/projects/<id>`, using the id from the store. Recent
  projects come later; keep it minimal so it is easy to extend.
- **Server fallback:** since paths are real, the server must answer
  `/projects/...` with the web's `index.html` (SPA fallback) when it serves
  the web, without shadowing `/api` and `/ws`. Check that Vite dev mode (both
  web targets) handles it too.
- **Dependencies:** adding `@tanstack/react-router` (and the router plugin, if
  used) is approved.
- **Tests:** cover the store's new parts (the project in its state, `ready`)
  in its existing Vitest tests.
- **Docs:** update `AGENTS.md` where it describes the web.

Done when:

- `/` shows the welcome page, and its link opens the live dashboard.
- Reloading on `/projects/<id>` works, both when the server serves the web and
  in Vite dev mode.
- An unknown id shows "project not found".
- There is still exactly one websocket per page (DevTools → Network → WS),
  also when navigating between `/` and the project page.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

The web is routed with TanStack Router (code-based): `/` is a welcome page
linking to the server's project, `/projects/$projectId` is the dashboard. The
server sends a project DTO (`id`, `name`) in the snapshot and answers page
paths with `index.html`. Every Done-when item was checked in headless Chrome.

### What was done

- `packages/server/src/projectInfo.ts` (new): `describeProject(projectPath)`
  gives `{ id, name }`. `id` = first 12 hex chars of SHA-256 of the real path
  of `git rev-parse --git-common-dir`; `name` = the repo folder's name.
- `packages/server/src/messages.ts`: `ProjectDto`; `snapshot` now carries
  `project`. `websocket.ts` takes the DTO as a third argument; `server.ts`
  derives it from `projectPath` (`startServer`'s signature is unchanged).
- `packages/server/src/app.ts`: SPA fallback after `express.static`. Any GET
  outside `/api` and `/ws` with no file extension gets `index.html`, so a
  missing `/assets/x.js` or `/api/nope` still gets a 404.
- `packages/web/src/projectStore.ts`: the state has `project`
  (`undefined` until the first snapshot), and the store has `ready`, a
  promise that resolves with the project on the first snapshot. The hot-reload
  handling (`import.meta.hot.data`) is unchanged.
- `packages/web/src/router.ts` (new): root route
  (`createRootRouteWithContext<{ projectStore }>`), `/` and
  `/projects/$projectId`, router created once at module level with
  `context: { projectStore: getProjectStore() }`, browser history, and
  `defaultPreload: 'intent'`. The project loader awaits
  `context.projectStore.ready` and throws `notFound()` on another id. It has a
  `pendingComponent` and a `notFoundComponent`; the root has a "Page not
  found" one.
- `packages/web/src/pages/` (new): `Dashboard.tsx` (was `App.tsx`; the heading
  is now the project name), `Welcome.tsx`, `NotFound.tsx` (project/page not
  found, link back to `/`), `Pending.tsx`.
- `packages/web/src/useProject.ts`: takes the store from the root route
  context (`useRouteContext({ from: rootRouteId })`) instead of calling
  `getProjectStore()`.
- `packages/web/src/index.tsx`: renders `<RouterProvider router={router} />`.
- `packages/web/src/projectStore.vi.test.ts`: snapshot messages now include
  `project` (required by the type). No new tests (user's decision).
- `@tanstack/react-router` added to `packages/web`. `AGENTS.md`: the server,
  project id, messages and web bullets.

### How it was checked

Ports 3000 and 5174 were taken by the user's processes, so I used server
3100 and Vite 5273 (browser target) / 5274 (electron target), with
`SERVER_PORT=3100`. A throwaway CDP script drove headless Chrome. It loaded
`/`, clicked the link, went back and forth three times, reloaded on
`/projects/<id>`, then opened `/projects/nope123` and `/foo/bar`. It counted
`Network.webSocketCreated` events, and for Vite also the upstream sockets to
port 3100 with `lsof -iTCP:3100 -sTCP:ESTABLISHED`.

- Server serving `web/dist/browser`: everything rendered as expected. Exactly
  1 websocket over three `/` ⇄ project round trips. A reload on
  `/projects/<id>` shows the live dashboard. An unknown id shows "Project not
  found." and its link goes back to `/`. An unknown path shows "Page not
  found."
- Vite dev, both targets: same results (Vite's own `appType: 'spa'` fallback
  handles reloads). The page had 1 `/ws` socket plus Vite's HMR socket, and 1
  upstream socket to the server. During an HMR update of
  `pages/Dashboard.tsx` and a full reload caused by editing
  `projectStore.ts`, there was still 1 upstream socket.
- curl: `/api/health` 200 JSON; `/api/nope`, `/ws` (plain GET),
  `/assets/missing.js` 404; `/`, `/projects/*`, `/apiary` 200 HTML.
- The id is the same (`2a7b92daa73f`) for the main checkout, a subfolder,
  and this worktree's subfolder.
- `yarn lint` and `yarn test` pass. Everything I started was stopped.
- Rebased onto `main` at `0ef9731` (PR #6, the server in an Electron
  utility process; this relay took over after the first rebasing agent was
  stopped). The only conflict was in `AGENTS.md`, and both sides were kept:
  the `server` bullet has the router's snapshot and SPA-fallback wording on
  top of #6's `startServer(options)` (reflowed to 80 columns), then #6's host
  interface bullet (`ServerOptions` with `dataDir`, the two entry files),
  then the project id bullet, the `messages.ts` bullet with `ProjectDto` and
  the router/store `web` bullet. #6's `app`, `DATA_DIR`, bundles and
  electronmon notes are unchanged. `server.ts` merged cleanly: #6's `dataDir`
  and `wss.once('error')` plus `describeProject(projectPath)` passed to
  `attachWebSocket`.
- `describeProject` runs `git` with `execSync`. If `projectPath` isn't a git
  repo it throws synchronously (as `new Project` just before it does). Under
  Electron this now happens inside the utility process, so `main.ts` logs
  the exit before `ready` and quits. Left as is.
- After the rebase: `yarn lint` (with `--force`) and `yarn test` pass;
  `npx tsc -p tsconfig.app.json --noEmit` and
  `npx tsc -p tsconfig.config.json --noEmit` in `packages/web` pass;
  `yarn workspace @monorepo/app build` bundles the router changes into
  `dist/server.cjs`.

### Key findings

- `yarn lint:ts` in `packages/web` runs `tsc -p tsconfig.json --noEmit`, and
  that tsconfig has `"files": []` plus references, so it type-checks nothing.
  The test file's type errors only showed up with
  `npx tsc -p tsconfig.app.json --noEmit` (which passes now).
- `notFound()` isn't an `Error`, so the `throw` needs an eslint-disable for
  `@typescript-eslint/only-throw-error`.
- A route file exporting both routes and components would lose React Fast
  Refresh. That is why the pages live in `pages/` and the routes in
  `router.ts`. Editing `router.ts` or `projectStore.ts` does a full page
  reload. That's fine: the old page and its socket go away.

### Decisions

- Code-based routing, not file-based: two routes don't need the Vite plugin
  or a generated route tree.
- Components get the store from router context via `useRouteContext({ from:
  rootRouteId })`. This uses the `Register` types and so avoids importing
  `router.ts` (no import cycle).
- `ready` stays resolved with the first project, across reconnects. The
  dashboard also compares the live `project.id` with `$projectId`, so if the
  server comes back watching another repo, it shows "Project not found".
- Router pending defaults are kept (pending component after 1 s). Setting
  `pendingMs: 0` would flash the spinner for the 500 ms `pendingMinMs` even
  when the data is already there.
- SPA fallback skips paths with an extension instead of checking `Accept`:
  browsers send `*/*` for scripts, so `Accept` doesn't tell pages apart.
- Id: hex instead of base64url, because it's URL-safe without escaping.

### Follow-ups

- Fix `packages/web`'s `lint:ts` so it type-checks (e.g. `tsc -b --noEmit`,
  or `-p tsconfig.app.json` plus `tsconfig.config.json`).
- `index.html`'s `<title>` is still `web`.
