---
title: Route the web with TanStack Router
version: 2
status: backlog
---

Restructure the web around TanStack Router with two routes:

- `/`: the welcome page.
- `/projects/$projectId`: the project dashboard (what `App.tsx` shows today).

Depends on task `T9GzSXjqxRWufgq9N4jYI` (the server serves the web, and the
web connects to `/ws` on its own host). Start from a `master` that includes
it.

This is groundwork for opening several projects later (recent projects, one
project per window, a `gittasker` command). Those are out of scope; the
server still watches exactly one project.

- **Project id (user's decision):** a short, stable id the server derives from
  the repo's git common dir, e.g. the first characters of a hash of its
  absolute path. It must be URL-safe and stay the same across restarts and
  for every worktree and subfolder of the same repo. Add a project DTO
  (`id`, plus a display name such as the repo folder's name) to the websocket
  `snapshot` in `packages/server/src/messages.ts`.
- **Welcome page (`/`):** a simple page that names the app and links to the
  server's project at `/projects/<id>`. Recent projects come later; keep it
  minimal so it is easy to extend.
- **Project page (`/projects/$projectId`):** the current dashboard. If the id
  doesn't match the server's project, show a "project not found" message with
  a link back to `/`, rather than an empty dashboard.
- **Routing setup:** code-based routes are fine for two pages; if you choose
  file-based routing with the Vite plugin, say why under Decisions. Use
  browser history (real paths, not `#/`).
- **Server fallback:** since paths are real, the server must answer
  `/projects/...` with the web's `index.html` (SPA fallback) when it serves
  the web, without shadowing `/api` and `/ws`. Check that Vite dev mode handles
  it too.
- **Dependencies:** adding `@tanstack/react-router` (and the router plugin, if
  used) is approved.
- **Docs:** update `AGENTS.md` where it describes the web.

Done when:

- `/` shows the welcome page, and its link opens the live dashboard.
- Reloading on `/projects/<id>` works, both when the server serves the web and
  in Vite dev mode.
- An unknown id shows "project not found".
- `yarn lint` and `yarn test` pass.
