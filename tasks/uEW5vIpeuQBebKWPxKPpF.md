---
title: Route the web with TanStack Router
version: 2
status: backlog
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
