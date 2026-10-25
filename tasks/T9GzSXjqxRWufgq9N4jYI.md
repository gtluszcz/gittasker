---
title: Serve the web from the server
version: 4
status: finished
updatedAt: 2026-10-25T11:16:24.960Z
summary: >-
  The server serves the built web, and the web connects to `/ws` on its own
  host. Electron became a window pointed at the server; `window.server` and
  `VITE_SERVER_*` are gone.
areas: [app, server, web]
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

## Report

### Summary

The server now serves the built web app, the web connects to `/ws` on its own
host, and Electron is a plain window pointed at the in-process server (or at
Vite in `dev`). The preload, `window.server`, `VITE_SERVER_*`, `.env` and
`base: './'` are gone.

### What was done

- `packages/server/src/app.ts`: `createApp(webRoot)` adds
  `express.static(webRoot)` after `/api/health` when `webRoot` is set.
- `packages/server/src/server.ts`: new `webRoot: string | undefined` option
  on `startServer`, passed to `createApp`.
- `packages/server/src/index.ts`: serves `WEB_ROOT`, default
  `packages/web/dist` (`join(__dirname, '../../web/dist')`), and logs it.
- `packages/web/src/useProject.ts`: connects to `ws(s)://${location.host}/ws`,
  with `wss` when the page is `https:`.
- `packages/web/vite.config.ts`: dropped `base: './'`; added `server.proxy`
  for `/api` and `/ws` (`ws: true`) to `http://localhost:${SERVER_PORT ??
  3000}`.
- `packages/app/src/main.ts`: passes `webRoot` (`../../web/dist` from
  `dist/`) and loads `RENDERER_URL ?? http://localhost:<port>/`; no
  `webPreferences`.
- Removed `packages/app/src/preload.ts` (and its esbuild entry in
  `packages/app/package.json`), `packages/web/src/env.d.ts`,
  `packages/web/.env`.
- `AGENTS.md` (server, web, app notes; Running; Gotchas) and `README.md`
  (server line) updated.

### Key findings

- The web's tsconfig already gets `vite/client` types from
  `configs/viteReact.json`, so `env.d.ts` could go entirely.
- Verified: after `yarn workspace @monorepo/web build`, the standalone server
  on port 3917 served `/` (dashboard HTML), `/assets/*.js` (200),
  `/api/health` (`{"ok":true}`) and a `/ws` snapshot. Killed afterwards.

### Decisions

- The standalone server finds the web via env var `WEB_ROOT`, defaulting to
  `packages/web/dist` relative to `server/src`. If the folder is missing, `/`
  is a 404 but the API still works; no warning added.
- Electron passes `webRoot` in `dev` too (harmless; the window loads Vite).
- Vite's proxy target port reads `SERVER_PORT` (default 3000), the same name
  the app uses, so `SERVER_PORT=4000 yarn workspace @monorepo/app dev` lines
  up for both processes.
- No SPA history fallback: the web has no client-side routes.

### Follow-ups

- No tests cover `createApp`/`startServer`; a Vitest test with `port: 0` and
  a temp `webRoot` would be cheap.
