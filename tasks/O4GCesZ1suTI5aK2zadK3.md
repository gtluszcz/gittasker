---
title: Run the server in a child process of Electron
version: 2
status: backlog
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
