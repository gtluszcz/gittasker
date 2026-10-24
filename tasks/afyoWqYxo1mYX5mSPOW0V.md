---
title: Connect to the websocket outside React
version: 2
status: backlog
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
