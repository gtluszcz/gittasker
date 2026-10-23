---
title: Fix Vite websocket proxy errors in dev
version: 2
status: finished
---

In dev mode (`yarn workspace @monorepo/app dev`), Vite's proxy for `/ws`
(`packages/web/vite.config.ts`) logs errors with full stack traces, each time
as a pair:

```
[renderer] 22:03:52 [vite] ws proxy error:
[renderer] Error: write EPIPE
[renderer]     at afterWriteDispatched (node:internal/stream_base_commons:159:15)
[renderer]     ...
[renderer]     at TCP.onStreamRead (node:internal/stream_base_commons:189:23)
[renderer] 22:03:52 [vite] ws proxy socket error:
[renderer] Error: write EPIPE
[renderer]     ...
```

They appeared at startup and again later in the same session. The dashboard
kept working: the web's `useProject` reconnects every second. Likely causes,
not confirmed:

- At startup, Vite is ready before Electron's in-process server listens, so the
  page's first connection is proxied to nothing.
- In `dev`, the server runs inside Electron, so every Electron restart
  (`electronmon` after a main-process rebuild) or quit drops the server
  side of open proxied sockets while Vite is still writing to them.

Do this:

1. Reproduce and find the actual cause(s). Write what triggers them under Key
   findings.
2. Fix it so a normal dev session (starting, restarting Electron, editing web
   or main code, quitting) prints no proxy stack traces. Prefer removing the
   cause (for example, the page not connecting until the server is up) over
   hiding it. Where an error is expected and harmless, such as the server going
   away during a restart, handling it quietly in the proxy config is fine.
3. Real problems must still be visible: if the server is down for good or
   something unexpected fails, a short one-line message is enough.

Keep the fix in dev setup and the web; don't change the production path (`app
start`, the server serving the web). Don't add dependencies without asking.

Done when the dev session above shows no stack traces, the dashboard still
reconnects after an Electron restart, and `yarn lint` and `yarn test` pass.

## Report

### Summary

Fixed. The pair came from React StrictMode in dev: the page's first
WebSocket was closed while still connecting, so Electron dropped the TCP
connection under Vite's proxy. `useProject` now lets the handshake finish and
closes the socket cleanly, and the Vite config shortens the proxy errors that
are expected in dev. Starting, restarting Electron, HMR and quitting now
print no stack traces.

### What was done

- `packages/web/src/useProject.ts`: in the effect cleanup, a socket that is
  still `CONNECTING` is closed in `onopen` instead of right away. Its
  `onmessage` is detached, so a late snapshot from it can't land in state.
- `packages/web/vite.config.ts`: a `customLogger` that wraps Vite's logger:
  - `ECONNREFUSED` on a proxy (server down): one line, `Server at … is not
    reachable, retrying`, printed once until a ws proxy connection opens again
    (`proxy.on('open')` in `configure`), which prints `… is reachable again`.
  - `EPIPE`/`ECONNRESET` on the ws proxy (a peer dropped the socket): not
    logged.
  - Everything else: Vite's normal output, stack included.

### Key findings

- Reproduced with Vite on 5273, the server or Electron on 3100
  (`SERVER_PORT=3100 RENDERER_URL=http://localhost:5273 electronmon .`). The
  user's own session was using 3000/5173.
- **Startup pair (the cause):** `index.tsx` renders in `<StrictMode>`, so in dev
  `useProject`'s effect runs, cleans up, and runs again. The cleanup called
  `socket.close()` on a socket still in `CONNECTING`. Chromium then drops
  the TCP connection mid-handshake. When the server's 101 response and
  snapshot reach Vite, its write to the browser socket fails with `write EPIPE`
  (or `read ECONNRESET`, depending on timing). One socket error makes Vite log
  both `ws proxy error` and `ws proxy socket error`, hence the pair. A Node
  `ws` client that terminates while connecting reproduces it without
  Electron.
- **The later pair (22:03:52)** was the same thing: every Electron restart
  (electronmon after a main rebuild) loads a new page, and that load hits the
  StrictMode abort again. Electron going away itself (restart, SIGTERM quit,
  even `kill -9` of client and server together) printed nothing in my runs.
  With the `useProject` fix alone, restarts and quit were already clean.
- **The suspected "Vite ready before the server" cause doesn't happen:**
  `main.ts` awaits `startServer` before it opens the window.
- **Not in the report but real:** while the server is down, every reconnect
  (once a second) printed an `AggregateError [ECONNREFUSED]` stack. In
  Electron dev this can't happen, since the page dies with the server. It does
  happen with the web in a browser plus a stopped server. That's now one line.
- `esbuild --watch=forever`'s first build rewrites `dist/main.cjs`, and that
  restarts a running electronmon. In `app dev` this doesn't matter: that
  build finishes long before `wait-on` lets electronmon start.

### Decisions

- Fixed the cause in the web, not by hiding it: the logger filter is only for
  the expected cases. I kept the same-origin proxy design from "Serve the web
  from the server" and didn't connect the page to the server port directly.
- Unknown proxy errors keep Vite's full output, not a one-liner, so real
  problems stay as visible as they were.
- I didn't touch the production path (`app start`, server serving the web) or
  any scripts.

### Follow-ups

- The proxy filter matches Vite's message text (`'proxy'`, `'ws proxy'`) and
  error codes. If a Vite upgrade rewords those messages, the full stacks come
  back; nothing breaks.
