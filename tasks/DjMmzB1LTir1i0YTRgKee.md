---
title: Add window.native for host-specific features
version: 4
status: finished
updatedAt: 2026-10-25T11:16:24.960Z
summary: >-
  Added `window.native` (type `Native` in web/src/native.ts), filled in by the
  Electron preload or by the browser build's preload. The web is built per host
  with `WEB_TARGET`.
areas: [app, server, web]
related: [T9GzSXjqxRWufgq9N4jYI]
pr: 4
---

Give the web one interface to features that differ between Electron and a
plain browser: `window.native`. The web never checks whether it runs in
Electron; it only calls `window.native`. Each host fills it in:

- In Electron, an Electron preload exposes it with `contextBridge`.
- In a browser, a browser preload script assigns it.

For starters the interface holds only the host's name (user's decision):

```ts
export type Native = { target: 'electron' | 'browser' }
```

Functions such as a folder picker come in later tasks.

**Layout (user's decisions):**

- `packages/web/src/native.ts`: the `Native` type and the global `Window`
  declaration for `window.native: Native` (an interface, with the
  eslint-disable comment AGENTS.md describes for declaration merging). Types
  only, no Electron imports: the web package must not depend on Electron.
- `packages/web/src/preload/browser.ts`: the browser implementation; assigns
  `window.native`.
- `packages/app/src/preload.electron.ts`: the Electron implementation. It lives
  in `app` because it imports `electron`. It checks itself against the same
  type with `import type { Native } from '@monorepo/web/src/native'`. Bundle
  it with esbuild next to `main.ts` (add it to `build:main`) and set it as
  `webPreferences.preload` for every window.

**Build target:** the web is built and served per target, set by the env var
`WEB_TARGET` (`browser` or `electron`). The browser preload is added to
`packages/web/index.html` only for the browser target, the way the user's
other project does it: `vite-plugin-ejs` in `packages/web/vite.config.ts`
with `viteEjsPlugin({ target: process.env['WEB_TARGET'] })`, and in the
`<head>`:

```html
<% if (target === 'browser') { %>
  <script type="module" src="/src/preload/browser.ts"></script>
<% } %>
```

The app's entry script stays later in `<body>`, so the preload runs first.
`vite.config.ts` fails with a clear error if `WEB_TARGET` is missing or
unknown. Adding `vite-plugin-ejs` is approved.

Scripts in `packages/web/package.json`, inline as AGENTS.md requires:

- `dev:browser` (port 5173) and `dev:electron` (port 5174), each with
  `--strictPort`, replacing `dev`.
- `build:browser` and `build:electron`, writing to `dist/browser` and
  `dist/electron`, replacing `build`. Mind the Yarn 4 gotcha: put
  `WEB_TARGET=…` right before `vite build`, not before `tsc -b && …`.

Then update what uses the old scripts and folder: the app's
`build:renderer` and `dev` use the electron target (Electron loads
`localhost:5174` in dev and serves `web/dist/electron` in prod), and the
standalone server's default web root becomes `packages/web/dist/browser`.

Nothing in the UI needs `window.native` yet; don't add UI for it.

**Docs:** update `AGENTS.md`: the `web` and `app` architecture notes, the
scripts and ports under Running, and a short note on `window.native` (what it
is, where each implementation lives, how to add a function).

Out of scope: running the server as a child process, the websocket store,
routing. Keep the current way Electron starts the server.

Done when:

- `yarn workspace @monorepo/app start` and `dev` work, and in the Electron
  window's DevTools `window.native.target` is `'electron'`.
- With the server running, `yarn workspace @monorepo/web dev:browser` serves
  the dashboard on 5173, and `window.native.target` is `'browser'`.
- The electron build doesn't contain the browser preload.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

Done. The web now gets `window.native` (`{ target: 'electron' | 'browser' }`)
from the host. Electron provides it through a `contextBridge` preload in
`app`, and the browser build provides it through a preload script that only
the `browser` build includes. The web is built and served per target
(`WEB_TARGET`). Electron still starts the server in-process, and the UI is
unchanged.

### What was done

- `packages/web/src/native.ts`: the `Native` type and the global
  `Window.native` declaration (types only).
- `packages/web/src/preload/browser.ts`: assigns
  `window.native = { target: 'browser' }`.
- `packages/web/index.html`: an EJS block adds the browser preload to
  `<head>` only when `target === 'browser'`.
- `packages/web/vite.config.ts`: `ViteEjsPlugin({ target })`, `outDir:
  dist/<target>`, and a clear error if `WEB_TARGET` is missing or unknown.
- `packages/web/package.json`: `dev:browser` (5173) and `dev:electron`
  (5174), both with `--strictPort`, plus `build:browser` and
  `build:electron`. These replace `dev` and `build`. `preview` now sets
  `WEB_TARGET=browser`. Added the dev dependency `vite-plugin-ejs@^1.8.0`.
- `packages/app/src/preload.electron.ts`:
  `contextBridge.exposeInMainWorld('native', native)`, type-checked against
  `Native`.
- `packages/app/src/main.ts`: every `BrowserWindow` gets
  `webPreferences.preload` (`dist/preload.electron.cjs`). `webRoot` is now
  `web/dist/electron`.
- `packages/app/package.json`: `build:main` bundles both entry points.
  `build:renderer` uses `build:electron`. `dev` uses `dev:electron`, and
  Electron waits for and loads `localhost:5174`.
- `packages/server/src/index.ts`: the default `WEB_ROOT` is
  `packages/web/dist/browser`. Updated the matching comment in
  `server/src/app.ts`.
- `AGENTS.md`: the `web` and `app` notes, a new `window.native` note, and the
  scripts and ports under Running.

### Key findings

- `vite-plugin-ejs@2.0.0` (the latest) moved `ejs` to a peer dependency, so
  using it would mean adding `ejs` as a second new dependency. `1.8.0` (from
  June 2026, same API) still ships `ejs@^6` as its own dependency, so I used
  that.
- Vite merges the two module scripts in `index.html` into one entry chunk.
  The preload's code comes first in the bundle (byte 724, while the
  `getElementById("root")` call is at byte ~196k), so it still runs before
  the app.
- `vitest.config.ts` imports `vite.config.ts`, so the `WEB_TARGET` check
  would break `yarn test`.

### Decisions

- Under Vitest (`process.env.VITEST` is set by Vitest before it loads
  configs), the target defaults to `browser`, because tests never render
  `index.html`. Outside Vitest the target is still required.
- I kept `preview` as `WEB_TARGET=browser vite preview` instead of removing
  it.

### Verification

Ports 3000 and 5173 were taken by the user's own processes (an Electron and
a Vite from the main checkout), so I used 3100/3101 and 5273 instead. 5174
was free, so `dev:electron` ran on its real port. I read `window.native`
with a throwaway Electron script in the scratchpad (not committed) that
calls `webContents.executeJavaScript`:

- Electron, prod-like: I loaded the built `dist/main.cjs` with
  `SERVER_PORT=3100`. The page at `localhost:3100/` gave
  `{"target":"electron"}`, and the dashboard rendered.
- `SERVER_PORT=3100 yarn workspace @monorepo/app start`: it builds, starts,
  and serves `dist/electron` on 3100.
- `SERVER_PORT=3100 yarn workspace @monorepo/app dev`: Vite runs on 5174 and
  its page has no browser preload. Loading the app's main with
  `RENDERER_URL=http://localhost:5174` gave `{"target":"electron"}`.
- Browser: I ran `PORT=3100 yarn workspace @monorepo/server dev` and
  `WEB_TARGET=browser SERVER_PORT=3100 vite --port 5273 --strictPort` (the
  same as `dev:browser` but on another port). A plain window with no preload
  gave `{"target":"browser"}` both on 5273 and on the server's own
  `dist/browser` page at 3100.
- The electron build has no browser preload: `dist/electron/index.html` has
  no preload script, and its JS has no `target:"browser"`.
- I stopped every process I started and checked that their ports were free
  afterwards.
- `yarn lint` and `yarn test` pass.

### Follow-ups

- Running the server as a child process of Electron (planned next).
- The first real `Native` function (e.g. a folder picker), which needs IPC
  from the preload to the main process.
