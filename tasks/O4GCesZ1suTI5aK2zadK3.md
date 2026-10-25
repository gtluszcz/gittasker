---
title: Run the server in a child process of Electron
version: 4
status: finished
updatedAt: 2026-10-25T11:16:24.960Z
summary: >-
  Electron runs the server in a `utilityProcess` (`dist/server.cjs`) in both dev
  and start, sending it the options and waiting for `ready`. The standalone
  server gained `DATA_DIR`.
areas: [app, server]
related: [DjMmzB1LTir1i0YTRgKee]
pr: 6
---

Today Electron's main process runs the server in-process (`startServer` in
`packages/app/src/main.ts`). Move the server into its own process, started by
Electron with `utilityProcess.fork()`, in **both dev and prod** (user's
decision), so the way the two processes connect is tested every time the app
runs in dev, and file watching never blocks Electron's main thread. The built
app still contains the server; the user installs and starts one app.

Do this after task `DjMmzB1LTir1i0YTRgKee` (`window.native`); both change
`main.ts` and the app's build scripts. Start from a `main` that includes it.

**The server's host interface.** The server needs parameters its host
provides, and they come from different places depending on the host, just as
the web has `window.native`. Make this explicit:

- In `packages/server`, one options type for everything a host provides,
  e.g. `ServerOptions` for `startServer`: the requested port, the project
  path, the web root, and a **data folder** for the server's own files
  (recent projects and the like later). Nothing uses the data folder yet:
  accept it and pass it along, but don't create files in it.
- Two thin entry files build these options, start the server and report on
  it; the server code itself stays the same for both:
  - **Standalone** (`packages/server/src/index.ts`, used by `server dev` and
    `server start`): options from env vars (`PORT`, `PROJECT_PATH`,
    `WEB_ROOT`, and a new `DATA_DIR` defaulting to a per-user folder such as
    `~/.config/gittasker`), logs to the console, stops on `SIGINT`.
  - **Electron** (`packages/app/src/server.electron.ts`, since it uses
    Electron's `process.parentPort`): options from what `main.ts` passes in
    (the data folder is `app.getPath('userData')`), and reports back to
    `main.ts` over `process.parentPort`.
- Choose how `main.ts` passes the options (fork arguments, env, or a first
  message) and record why under Decisions. Type the messages between the two
  processes in one shared file, so both sides are checked by the compiler.

**Electron side (`main.ts`):**

1. Fork the bundled server entry with `utilityProcess.fork()`.
2. Wait for its ready message with the actual port (`{ type: 'ready', port }`
   or similar); only then open the window.
3. Stop the server process when the app quits.
4. If the server process exits unexpectedly, log it. Restarting it or
   showing it in the UI is out of scope; list it under Follow-ups.

**Build:** esbuild bundles `server.electron.ts` to
`packages/app/dist/server.cjs` next to `main.cjs` (the server and
`filesystem` sources included, as for `main.cjs` today). In `app dev` it
rebuilds in watch mode, and Electron restarts when `main.cjs` or `server.cjs`
changes. Check that `electronmon` actually notices `server.cjs`, since
`main.cjs` doesn't `require` it; configure what it watches in the
`electronmon` key of `packages/app/package.json` if needed.

**Unchanged:** the window still loads the web's dev server in `app dev` and
the server's URL in `app start`; the standalone server keeps working for the
browser target; the port stays fixed (default 3000, `SERVER_PORT`) because
the web's dev proxy points at it.

**Docs:** update `AGENTS.md`: the `app` and `server` architecture notes (the
server runs in a utility process, the two entry files, the host interface),
the Gotchas about bundling, and `DATA_DIR` under Running.

Done when:

- `yarn workspace @monorepo/app start` and `dev` show the live dashboard, and
  the server runs as a separate process (visible in Activity Monitor or
  `ps`, not inside the Electron main process).
- In `app dev`, editing server or `filesystem` code restarts it and the
  dashboard reconnects.
- Quitting the app leaves no server process behind and port 3000 free.
- `yarn workspace @monorepo/server dev` still serves the browser target.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

Electron now runs the server in a `utilityProcess` in both `app dev` and
`app start`. `main.ts` forks `dist/server.cjs`, sends it the options, waits
for `ready` with the real port, then opens the window. It kills the server on
quit and logs it if the server exits on its own. The standalone server works
as before and now also takes `DATA_DIR`.

### What was done

- `packages/server/src/server.ts`: `ServerOptions` is now the host
  interface, with comments, plus a new `dataDir` (accepted, not used, never
  created). `startServer`'s signature is unchanged. In its body only the
  startup error handler changed: it listens on `wss` instead of `server`
  (see Key findings).
- `packages/server/src/index.ts`: the standalone entry builds `ServerOptions`
  from `PORT`, `PROJECT_PATH`, `WEB_ROOT` and `DATA_DIR` (default
  `~/.config/gittasker`) and logs the data folder too.
- `packages/app/src/serverProcess.ts` (new): the typed messages,
  `MainToServerMessage` (`start` with the options) and
  `ServerToMainMessage` (`ready` with the port, or `error` with a message).
- `packages/app/src/server.electron.ts` (new): the Electron entry. It waits
  for `start` on `process.parentPort`, calls `startServer`, and replies
  `ready` or `error`.
- `packages/app/src/main.ts`: `forkServer()` forks with
  `serviceName: 'gittasker server'` (the name in Activity Monitor), posts
  `start`, and resolves on `ready`. On `error`, or an exit before `ready`, it
  kills the server, logs the reason and quits the app. On `will-quit` it
  kills the server. An exit we didn't cause is logged as
  `Server process exited (code N)`.
- `packages/app/package.json`: `build:main` also bundles
  `server=src/server.electron.ts` to `dist/server.cjs`. `dev:electron` runs
  `electronmon . dist/server.cjs`.
- `AGENTS.md`: the `server` and `app` notes, a new "server's host interface"
  note, `DATA_DIR` under Running, and the Gotchas about the bundles and
  electronmon.

### Key findings

- **electronmon** counts as main-process files only the ones `main.cjs`
  `require`s and **every command-line argument that resolves to a file**
  (`addMainFile` in `node_modules/electronmon/src/hook.js`). Any other change
  under `packages/app` only reloads the windows. So a forked `server.cjs`
  would only have reloaded the window, and the server would have kept
  running old code. Passing it as an extra argument
  (`electronmon . dist/server.cjs`) makes it a main file. Electron ignores
  the extra argument. Checked: the log shows
  `main file change: dist/server.cjs` → `restarting app due to file change`.
- An existing bug: `ws` re-emits the HTTP server's `error` (e.g.
  `EADDRINUSE`) on the `WebSocketServer`, which had no listener. So a taken
  port crashed the process with "Unhandled 'error' event" instead of
  rejecting `startServer`. Fixed by listening on `wss` instead.
- If `server.electron.ts` calls `process.exit` right after `postMessage`,
  the message is lost. So on failure it only reports `error`, and
  `main.ts` kills the process.
- The utility process dies with Electron even when the main process is
  killed with `SIGKILL`, so no orphan is left.
- esbuild in watch mode doesn't rewrite unchanged output, so a comment-only
  edit restarts nothing. A code edit restarts the app.
- `app dev` restarts Electron once at startup, because the first watch build
  rewrites `dist/`. This happened before this task too (with `main.cjs`).

### Decisions

- **The options go in the first message** (`{ type: 'start', options }`)
  instead of fork arguments or env vars. They stay typed end to end
  (`ServerOptions` inside `MainToServerMessage`), so there's no string
  encoding or parsing, and the entry doesn't read `process.env` itself.
  `parentPort` queues the message until the handler is registered, so
  there's no race.
- The server is stopped with `kill()`, not a `stop` message plus a graceful
  `close()`. Watchers and sockets die with the process. electronmon's reset
  calls `app.exit` from its own `will-quit` handler, so `main.ts` couldn't
  wait for a graceful stop anyway.
- If the server fails to start, the app logs the error and quits rather than
  opening a window that can't connect.
- The bundle is named `server.cjs` with esbuild's `name=entry` syntax, as the
  task asked. The preload keeps its existing name.
- `webRoot` is still computed in `main.ts`. Both bundles are in `dist/`, and
  this keeps the server entry free of path logic.

### How it was tested

The user had ports 3000 and 5174 in use (their own `app dev`), and another
worker used 3100 later. So I tested on other ports, without changing any
committed script:

- `SERVER_PORT=3100 yarn workspace @monorepo/app start` (later
  `SERVER_PORT=3200 electron .`): `lsof` shows the listener is
  `Electron Helper --type=utility --utility-sub-type=node.mojom.NodeService`,
  a child of the Electron main process, not the main process itself.
  `/api/health` and `/` respond. The window's websocket is connected.
- `SERVER_PORT=3000` (taken): the window never opens, and the app logs
  `Server failed to start: Error: listen EADDRINUSE …` and quits. This shows
  the window waits for `ready`.
- Killing the server process (`kill <pid>`): logged
  `Server process exited (code 15)`.
- Quitting the app (`SIGTERM` to the main process): no server process left,
  the port is free, and nothing is logged.
- `app dev`, run as its three parts with Vite on 5391 and the server on
  3291: the server runs in a utility process. Editing `main.ts` restarts
  Electron. A code edit in `packages/filesystem/src/git.ts` (temporary,
  reverted) rebuilt `server.cjs`, electronmon restarted, a new server pid
  took the port, and Vite's websocket proxy reconnected. `SIGKILL` on the
  Electron main process left no server behind.
- Standalone `PORT=3291 tsx src/index.ts`: serves `/api/health` and logs
  `Data folder: ~/.config/gittasker` (the folder isn't created).
- `yarn lint` and `yarn test` pass.

### Follow-ups

- Restart the server when it exits unexpectedly, and show its state in the
  UI.
- Standalone `index.ts` still has no error handler on `startServer`, so a
  taken port now ends with an unhandled rejection: a clean stack trace
  instead of a crash inside `ws`. It could log a short message and exit 1.
- Use `dataDir` (recent projects) once a feature needs it.
