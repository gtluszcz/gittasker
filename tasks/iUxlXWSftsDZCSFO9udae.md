---
title: List and add projects on the welcome page
version: 2
status: backlog
---

Turn the welcome page (`/`, `packages/web/src/pages/Welcome.tsx`) into a
project picker. It lists the stored projects, lets the user open one, and
lets the user add a project by choosing its folder. The data comes from the
server's project API, loaded with TanStack Query.

**Order:** start from a `main` that includes task `QLirb9IupJz6brRLAf6Mk`
(project CRUD endpoints: `GET`/`POST /api/projects`, plus the shared API types
it adds). Use its endpoints and types as they are. If something is missing
there, ask before changing the server.

**Listing and opening (user's request):**

- Fetch `GET /api/projects` with TanStack Query (`@tanstack/react-query`,
  approved). Show each project's name and path. Use the name from the API if
  it has one; otherwise use the last segment of the path.
- Each project links to `/projects/<id>`.
- Show a loading state and an error state. An empty list shows a short hint
  to add a project.
- **The server still watches only one project (user's decision: accept it
  for now).** Only that project, the one in the websocket snapshot
  (`useProject().project`), opens a live dashboard. Mark it in the list,
  e.g. "open".
  - Opening any other stored project shows a clear message: it is known but
    not watched yet. It must not show "Project not found".
  - An id that isn't stored at all still shows "Project not found".
  - Watching any stored project (a connection per project id) is the next
    task. Don't build it, but keep the code open to it.
- **Wiring Query into the router:**
  - Create one `QueryClient` at module level, like the router.
  - Pass it to the router as context next to `projectStore`, and wrap the
    app in `QueryClientProvider`.
  - Loaders that need the list use `queryClient.ensureQueryData` with the
    same query options as the component, so a fetch is never duplicated.
  - Put the query options (key + fetcher) in one module, e.g.
    `web/src/projectsQuery.ts`.

**Adding a project (user's request):**

- An "Add project" button calls a new `window.native` function:

  ```ts
  // The absolute path of a folder the user chose, or `null` if cancelled
  pickFolder: () => Promise<string | null>
  ```

  Add it to `Native` in `packages/web/src/native.ts` and implement it in both
  preloads, as `AGENTS.md` describes:
  - **Electron** (`packages/app/src/preload.electron.ts`): `ipcRenderer.invoke`
    with a channel that `main.ts` handles with
    `dialog.showOpenDialog({ properties: ['openDirectory'] })`. Name the
    channel once in a shared constant.
  - **Browser** (`packages/web/src/preload/browser.ts`, user's decision): the
    user types or pastes the path, e.g. with `window.prompt`. Chrome's
    `showDirectoryPicker()` can't be used, because it never reveals a
    folder's absolute path and the server needs one.
- With the path, `POST /api/projects` through a TanStack Query mutation. On
  success, invalidate the list. On a 400 (not a git repo, or the path doesn't
  exist), show the server's message next to the button.
- The web still never checks which host it runs in. It only calls
  `window.native.pickFolder()`.

**Out of scope:** removing projects from the UI, watching non-current
projects, recent-project ordering, and a server-side folder browser. List
them under Follow-ups if they matter. No tests (the user said "no tests for
now"). Keep existing tests passing.

**Docs:** update `AGENTS.md`:
- the `web` note (TanStack Query, the query client in router context),
- the `window.native` note (`pickFolder`, and the IPC channel as the pattern
  for Electron-only work).

Done when:

- The welcome page lists the stored projects, marks the watched one, and its
  link opens the live dashboard. Another stored project shows the "not
  watched yet" message, and an unknown id shows "Project not found".
- In Electron, "Add project" opens the native folder picker. Choosing a repo
  adds it to the list, and cancelling does nothing.
- In the browser (`dev:browser`), "Add project" asks for a path. A valid repo
  is added, and an invalid path shows the server's error.
- There is still one websocket per page.
- `yarn lint`, `yarn test` and the web's real type check
  (`npx tsc -p tsconfig.app.json --noEmit` in `packages/web`) pass.
