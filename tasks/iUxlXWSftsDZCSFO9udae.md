---
title: List and add projects on the welcome page
version: 4
status: finished
updatedAt: 2026-10-25T11:16:24.960Z
summary: >-
  The welcome page lists the stored projects with TanStack Query, opens them,
  and adds one through `window.native.pickFolder()` and `POST /api/projects`.
areas: [app, web]
related: [OUtQETr7TcdRIBzbrsHcl, QLirb9IupJz6brRLAf6Mk]
pr: 9
---

Turn the welcome page (`/`, `packages/web/src/pages/Welcome.tsx`) into a
project picker. It lists the stored projects, lets the user open one, and
lets the user add a project by choosing its folder. The data comes from the
server's project API, loaded with TanStack Query.

**Order:** start from a `main` that includes these two tasks:
- `QLirb9IupJz6brRLAf6Mk`: the project CRUD endpoints, `GET`/`POST
  /api/projects`, and the shared API types in `api.ts`.
- `OUtQETr7TcdRIBzbrsHcl`: watching projects per connection. Every stored
  project opens a live dashboard. The welcome page is REST only, with a
  plain-`fetch` list that this task replaces.

Use their endpoints, types and store registry as they are. If something is
missing, ask before changing the server.

**Listing and opening (user's request):**

- Fetch `GET /api/projects` with TanStack Query (`@tanstack/react-query`,
  approved). Show each project's name and path. Use the name from the API if
  it has one; otherwise use the last segment of the path.
- Each project links to `/projects/<id>`.
- Show a loading state and an error state. An empty list shows a short hint
  to add a project.
- **The welcome page stays REST only (user's decision):** it opens no
  websocket.
- **Wiring Query into the router:**
  - Create one `QueryClient` at module level, like the router.
  - Pass it to the router as context next to the project store registry, and
    wrap the app in `QueryClientProvider`.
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

**Out of scope:** removing projects from the UI, recent-project
ordering, and a server-side folder browser. List
them under Follow-ups if they matter. No tests (the user said "no tests for
now"). Keep existing tests passing.

**Docs:** update `AGENTS.md`:
- the `web` note (TanStack Query, the query client in router context),
- the `window.native` note (`pickFolder`, and the IPC channel as the pattern
  for Electron-only work).

Done when:

- The welcome page lists the stored projects through TanStack Query, and each
  link opens that project's live dashboard. An unknown id shows "Project not
  found".
- In Electron, "Add project" opens the native folder picker. Choosing a repo
  adds it to the list, and cancelling does nothing.
- In the browser (`dev:browser`), "Add project" asks for a path. A valid repo
  is added, and an invalid path shows the server's error.
- The welcome page opens no websocket, and a project page opens exactly one.
- `yarn lint`, `yarn test` and the web's real type check
  (`npx tsc -p tsconfig.app.json --noEmit` in `packages/web`) pass.

## Report

### Summary

Done. The welcome page lists the stored projects with TanStack Query (name
from the path's last segment, plus the path), links each to its dashboard,
and has an "Add project" button that goes through the new
`window.native.pickFolder()` and a `POST /api/projects` mutation. No server
changes.

### What was done

- Added `@tanstack/react-query` to `packages/web`.
- `packages/web/src/projectsQuery.ts`: the module-level `queryClient`,
  `projectsQuery` (key `['projects']` + fetcher), `addProject(path)`,
  `projectName(project)` and `ApiError` (status + the server's
  `ApiErrorDto.error` as message).
- `packages/web/src/index.tsx`: wraps the router in `QueryClientProvider`.
- `packages/web/src/router.ts`: router context is now
  `{ projectStores, queryClient }`; the welcome route's loader starts the
  list query without awaiting it. The project route is unchanged.
- `packages/web/src/pages/Welcome.tsx`: `useQuery(projectsQuery)` with
  loading, error and empty ("No projects yet. Add one…") states; the
  `AddProject` button calls `pickFolder`, does nothing on `null`, otherwise
  runs a `useMutation` that invalidates the list on success and shows the
  error message next to the button.
- `pickFolder: () => Promise<string | null>` in `packages/web/src/native.ts`,
  implemented in `packages/web/src/preload/browser.ts` (`window.prompt`,
  trimmed, empty → `null`) and `packages/app/src/preload.electron.ts`
  (`ipcRenderer.invoke`). `packages/app/src/ipc.ts` names the channel once
  (`IpcChannel.pickFolder = 'native:pickFolder'`); `packages/app/src/main.ts`
  handles it with `dialog.showOpenDialog({ properties: ['openDirectory'] })`,
  attached to the window that asked.
- `AGENTS.md`: the `web` note (TanStack Query, query client in router
  context, welcome page behaviour) and the `window.native` note
  (`pickFolder`, the `IpcChannel` pattern for Electron-only work).

### Key findings

- `ensureQueryData` and `prefetchQuery` are deprecated in the installed
  version (5.104), and the lint config fails on deprecated APIs. The
  replacement is `queryClient.query({ ...options, staleTime: 'static' })`
  (same behaviour as `ensureQueryData`), with `.catch` to swallow errors.
- Checked with headless Chromium against the standalone server
  (`PORT=3100`, temp `DATA_DIR`): the empty hint shows, `/nope` shows "Not a
  folder: /nope", a real repo is added and listed, hovering its link opens
  no websocket, the welcome page opens none, the dashboard opens exactly
  one (`/ws?project=<id>`), and `/projects/doesnotexist` shows "Project not
  found".
- Checked in Electron (`SERVER_PORT=3100`, `--user-data-dir=<tmp>`) with
  `dialog.showOpenDialog` stubbed from the main process: cancelling leaves
  the list empty, and choosing the repo adds it and its dashboard connects.
  Nobody clicked the real native dialog by hand.
- The worktree's `node_modules/electron` had no binary; `node
  node_modules/electron/install.js` fixed it.

### Decisions

- The welcome loader doesn't await the query, so the page renders right
  away with its own loading and error states instead of a route pending or
  error component. A hover preload of `/` warms the list; that's safe
  because it's REST only.
- Query errors go to the page, not the loader (the loader swallows them),
  so a failed list doesn't replace the whole page.
- Any mutation error (not only 400) is shown next to the button, with the
  server's message when it sent one.
- The query client lives in `projectsQuery.ts` rather than its own file,
  next to the only query it serves today; split it out when there are more.
- Default `staleTime` (0): the list refetches on each visit to `/`, which is
  cheap and keeps it fresh after projects are added elsewhere.

### Follow-ups

- Removing projects from the UI (`DELETE /api/projects/:id` exists).
- Recent-project ordering (would need stored timestamps: a server change).
- A server-side folder browser for the browser target, instead of a typed
  path.
- Opening the added project right after "Add project".
