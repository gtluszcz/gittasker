---
title: Serve the web from the server
version: 2
status: backlog
---

Make the server serve the built web app, so the web always talks to the
server it was loaded from. Server + web should be a complete app without
Electron, and Electron a thin wrapper: a window pointed at the server.

Today Electron loads `web/dist/index.html` from `file://`, so the page can't
know the server's address. It gets it from the preload (`--server-port` in
`additionalArguments` → `window.server`) or, in a plain browser, from the
build-time `VITE_SERVER_HOST`/`VITE_SERVER_PORT` in `packages/web/.env`. Once
the server serves the page, the page finds the server from its own address
(`location.host`), and all of that goes away.

- **Server:** serve a built `web/dist` folder statically from the Express app
  (`packages/server/src/app.ts`). Its location differs between running the
  server alone and inside the Electron bundle, so `startServer` takes it as an
  option (for example `webRoot`); without it, the server serves only the API
  as today. Running the server alone (`packages/server/src/index.ts`) must be
  able to serve the dashboard; pick how it finds `web/dist` (env var, default
  path) and record the choice under Decisions.
- **Web:** `useProject` connects to `/ws` on the page's own host (`ws:` or
  `wss:` to match `location.protocol`) instead of reading `window.server` or
  the `VITE_SERVER_*` variables.
- **Vite dev mode:** the page comes from Vite (port 5173) while the server
  runs on 3000. Configure Vite's proxy to forward `/ws` (websocket) and `/api`
  to the server, so the page talks to its own address in dev too.
- **Electron:** load `http://localhost:<port>/` from the in-process server
  instead of the file. In `dev`, keep loading the Vite address
  (`RENDERER_URL`).
- **Remove what's no longer needed:** the port passed to the preload
  (`additionalArguments`, `window.server`; drop `preload.ts` and its build
  entry if nothing is left in it), the `Window` and `ImportMetaEnv` additions
  in `packages/web/src/env.d.ts`, `packages/web/.env`, and `base: './'` in
  `packages/web/vite.config.ts`.
- **Docs:** update `AGENTS.md` where it describes the old setup: the `web` and
  `app` architecture notes, `base: './'` under Running, and the ports. Update
  `README.md` if it mentions them.

Out of scope: several projects per server, recent projects, one window per
project and a `gittasker` command. Those come in later tasks.

Done when:

- `yarn workspace @monorepo/app start` and `yarn workspace @monorepo/app dev`
  both show the live dashboard (dev with hot reload).
- After building the web, running the server alone serves the full dashboard
  at `http://localhost:3000`.
- `yarn lint` and `yarn test` pass.
