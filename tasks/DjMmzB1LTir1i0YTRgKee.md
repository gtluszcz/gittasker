---
title: Add window.native for host-specific features
version: 2
status: backlog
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
