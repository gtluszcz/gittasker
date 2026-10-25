---
title: Connect to the websocket outside React
version: 4
status: finished
updatedAt: 2026-10-25T11:16:24.960Z
summary: >-
  The websocket moved into a page-wide store outside React (read with
  `useSyncExternalStore`), so React never opens or closes it. This ended the dev
  ws proxy errors.
areas: [web]
related: [LwBAaXYC2ZAPK4PhgQOCW]
pr: 3
---

Move the web's websocket connection out of React components into a store
that lives for the whole page, so React's lifecycle never opens or closes the
connection.

**Why.** `useProject` (`packages/web/src/useProject.ts`) opens the socket in a
`useEffect` and closes it on cleanup. In dev, React StrictMode
(`packages/web/src/index.tsx`) runs every effect twice, so each page load
closes the first socket while it is still connecting. Vite's dev proxy then
logs a pair of `ws proxy error` / `ws proxy socket error` stack traces
(`write EPIPE`). Each Electron restart loads a new page and repeats it. Task
`LwBAaXYC2ZAPK4PhgQOCW` found this cause; its first fix (a custom Vite logger)
was rejected. This task replaces it: fix where and how the web connects, with
no custom Vite config or logging.

**What to build:**

- A store module in `packages/web/src` that owns the one websocket for the
  page, with today's behaviour: connect to `/ws` on the page's own host,
  apply the `snapshot` and event messages (the logic in `applyMessage` today),
  reconnect every second after a close, and track the connection status
  (`connecting` / `open` / `closed`).
- The socket is created once, when the store is first used, and stays open
  for the life of the page. React subscribing and unsubscribing (StrictMode,
  remounts, route changes later) must not open or close it.
- Components read it with `useSyncExternalStore`; `useProject` becomes a thin
  hook over the store, so `App.tsx` doesn't need to change. The state the
  store hands out must be immutable and keep the same reference until it
  changes, as `useSyncExternalStore` requires.
- Hot reload: when Vite replaces the store module in dev, the old socket must
  be closed (`import.meta.hot.dispose`), so edits don't pile up connections.
- Keep StrictMode on.
- Keep it easy to extend: later tasks add a welcome page and several projects
  (a connection per project id), so don't hard-code anything that blocks
  that, but don't build it now either.

No new dependencies; plain React and the browser's `WebSocket` are enough.

**Tests:** cover the store's logic with Vitest where it doesn't need a real
socket (applying messages, keeping the state's reference until it changes,
reconnect scheduling with a fake `WebSocket` and fake timers).

Done when:

- `yarn workspace @monorepo/app dev` prints no `ws proxy` errors on start,
  on an Electron restart (edit `packages/app/src/main.ts`) or after editing
  web code, and the dashboard stays live and reconnects after restarts.
- In the browser's DevTools (Network → WS) there is one websocket per page
  load, also after hot reloads.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

The web's websocket now lives in a page-wide store outside React.
`useProject` reads it with `useSyncExternalStore`, so StrictMode and remounts
never open or close the socket. In a dev run there were no `ws proxy` errors
and one socket per page, also after Electron restarts and hot reloads.
`App.tsx`, `vite.config.ts` and the server are unchanged, and StrictMode is
still on.

### What was done

- `packages/web/src/projectStore.ts` (new):
  - `applyMessage`: moved here from `useProject.ts`, unchanged.
  - `createProjectStore({ url, reconnectDelayMs?, createSocket? })`: connects
    when created, reconnects 1 s after a close, and tracks `connecting` /
    `open` / `closed`. It exposes `getState` / `subscribe` / `close`. The state
    is an immutable `{ worktrees, status }` object that gets a new reference
    only when something changes.
  - `getProjectStore()`: the page's single store, created lazily on first
    use. The URL is `/ws` on the page's own host, as before.
- `packages/web/src/useProject.ts`: now a thin hook,
  `useSyncExternalStore(store.subscribe, store.getState)`.
- `packages/web/src/projectStore.vi.test.ts` (new, 11 tests): `applyMessage`;
  the state keeping its reference until it changes; subscribing never opening
  or closing a socket; reconnect timing with fake timers and a fake socket;
  `close()` stopping reconnects.

### Key findings

- **`import.meta.hot.dispose` never runs for `projectStore.ts`.** Vite's HMR
  client runs `dispose` only for the module that accepts the update
  (`node_modules/vite/dist/client/client.mjs`, `fetchUpdate`). React Refresh
  makes `App.tsx` that module, not the store. With `dispose`, each edit to the
  store left one more socket open (measured: 1 → 2 → 3). Instead, the store
  is kept in `import.meta.hot.data`, which Vite keeps per module across
  updates, and each new copy of the module closes the previous copy's store
  when it loads.
- Appending a comment to `packages/app/src/main.ts` doesn't restart Electron:
  esbuild drops comments, so `dist/main.cjs` stays the same. To trigger a
  restart you need a real code change, e.g. `console.log(...)`.

### Decisions

- `createSocket` and `reconnectDelayMs` can be injected, for tests. The store
  is a plain factory, so supporting several projects later means a
  `Map<projectId, ProjectStore>` behind `getProjectStore(id)`. Nothing for
  that is built yet.
- After a hot update of the store module, the new store starts from an empty
  state and loads a fresh snapshot. The old state isn't carried over, so new
  code never runs on old state.
- `ProjectState.worktrees` is typed `readonly WorktreeDto[]`. `App.tsx` works
  with it as it is.

### Verification

`yarn lint` and `yarn test` pass. Ports 3000 and 5173 were taken by the user,
so the app dev setup ran by hand on 3100 / 5273 (server in Electron via
`SERVER_PORT=3100`, Vite `--port 5273`, `electronmon`). Upstream websockets
from Vite's proxy, counted with `lsof`:

- 1 on start
- 1 after two Electron restarts
- 1 after edits to `App.tsx`, `useProject.ts` and two edits to
  `projectStore.ts`

The log had no `proxy`, `error` or `EPIPE` lines. I didn't open DevTools
(Network → WS); the socket count above stands in for that check.

### Follow-ups

- `AGENTS.md` says the web takes its server address from `window.server` or
  `VITE_SERVER_*`. The code connects to the page's own host instead (Vite
  proxies `/ws`). The doc needs updating; that is outside this task.
