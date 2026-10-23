---
title: Fix Vite websocket proxy errors in dev
version: 2
status: backlog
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
