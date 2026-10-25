---
title: Add project CRUD endpoints to the server
version: 4
status: finished
updatedAt: 2026-10-25T11:16:24.960Z
summary: >-
  Added `/api/projects` (add, list, get, remove), stored in
  `<dataDir>/data.json` through a queued, atomic data store.
areas: [server]
related: [O4GCesZ1suTI5aK2zadK3, uEW5vIpeuQBebKWPxKPpF]
pr: 7
---

Let the server remember projects: a REST API under `/api/projects` that adds,
lists, reads and removes projects, stored in one JSON file in the server's
data folder. This is groundwork for recent projects and opening several projects;
nothing watches or shows the stored projects yet.

**Order:** start from a `main` that includes PR #5 (task
`uEW5vIpeuQBebKWPxKPpF`, routing). It adds the project id
(`packages/server/src/projectInfo.ts`) that this task reuses. PR #6 (task
`O4GCesZ1suTI5aK2zadK3`) added `dataDir` to `ServerOptions`, which this task
starts using.

**Endpoints (user's request: "simple crud endpoints for projects"):**

- `POST /api/projects` with a JSON body `{ "path": "<absolute path>" }`:
  adds the project and returns it. The handler comes up with the id (user's
  words). Adding a path from a repo that is already stored returns the
  existing project instead of a duplicate.
- `GET /api/projects`: lists all stored projects.
- `GET /api/projects/:id`: one project, or 404.
- `DELETE /api/projects/:id`: removes it, or 404.

No update endpoint: the id comes from the path, so a different path is a
different project.

**Ids:** reuse `describeProject` from `projectInfo.ts`, so a stored project
has the same id as the one the server watches, and every worktree or
subfolder of a repo maps to the same project. If the path doesn't exist or
isn't inside a git repo, answer 400 with a short error message instead of
crashing.

**Storage (user's decision): a single JSON file per server, with a
`projects` key inside**, e.g. `<dataDir>/data.json`:

```json
{ "projects": { "2a7b92daa73f": { "path": "/Users/…/gittasker" } } }
```

- `projects` is an object keyed by id (agreed with the user), so lookups,
  deletes and duplicate checks need no searching. Each entry holds at least
  `path`. The API returns `{ id, path }`.
- Leave room for other top-level keys later, and keep any unknown keys when
  rewriting the file.
- The server creates the folder and file when it first writes. This replaces
  the "never creates it" rule for `dataDir` in `ServerOptions`' comment and
  `AGENTS.md`.
- Write atomically (a temporary file, then rename), so a crash never leaves
  half a file.
- A missing file means no projects. A file that can't be parsed is an error
  the server reports (500 with a short message, and logged). It must never be
  overwritten, so nothing is lost.
- No in-memory cache: read the file each time, so hand edits aren't lost.

**Write queue (agreed with the user).** Concurrent requests must not lose
each other's changes. Use a small store module, e.g.
`packages/server/src/dataStore.ts` with `read()` and `update(change)`:

- `update` chains every change on one promise, so they run one at a time.
- **Inside the queue, run the whole read → change → write**, not only the
  write. Otherwise two requests read the same old file and one change is
  lost.
- After each run, set the chain's tail to `run.catch(() => undefined)`, so
  one failed update doesn't block the ones after it. The caller still gets
  its own rejection.
- `change` is synchronous and only edits the data. Slow work, such as
  `describeProject` and validation, happens before entering the queue.
- Reads don't need the queue, because writes are atomic.
- No new dependencies.

**One server per data folder (agreed with the user).** The queue only
covers one process. Two servers on the same data folder can still overwrite
each other. By default they don't share one: Electron uses `userData`, and
the standalone server uses `~/.config/gittasker`. Document this in
`AGENTS.md` and in `ServerOptions`' `dataDir` comment. Don't add file
locking; list it under Follow-ups.

**Types:** put the request/response types (e.g. `ProjectRecordDto`) in a
file shared with `web`, like `messages.ts`, with no Node-specific imports.

**Rule change (user's decision):** `AGENTS.md` says "Add REST endpoints only
for commands (writes), not reads". The user asked for `GET` endpoints here, so
update that rule: stored data such as the project list may be read over REST;
the live state of the watched project stays on the websocket.

**Out of scope:**

- Watching the stored projects. The server still watches only
  `projectPath`.
- Web UI. The welcome page doesn't list projects yet.
- Live updates of the list over the websocket.
- Tests (the user: "no tests for now").

**Docs:** update the `server` notes in `AGENTS.md`: the endpoints, the
storage layout in the data folder, and the REST rule above.

Done when:

- With the standalone server (`DATA_DIR` set to a temporary folder),
  `curl` can add a project (twice for the same repo gives one entry), list
  it, get it, delete it, and gets 400 for a non-repo path and 404 for an
  unknown id.
- `<DATA_DIR>/data.json` holds the projects under `projects`, and survives a
  server restart.
- Several `POST`s sent at the same time (e.g. `curl … &` for a few different
  repos or worktrees of different repos) all end up in the file.
- `/api/health`, `/ws` and the SPA fallback still work.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

Done. The server now has `POST/GET/GET :id/DELETE :id` under `/api/projects`,
stored in `<dataDir>/data.json` through a small queued, atomic store. Every
Done-when check passed with `curl` against the standalone server, and
`yarn lint --force` and `yarn test` pass.

### What was done

- `packages/server/src/api.ts` (new, shared with `web`, no Node imports):
  `ProjectRecordDto` (`{ id, path }`), `AddProjectRequestDto`, `ApiErrorDto`
  (`{ error }`).
- `packages/server/src/dataStore.ts` (new): `createDataStore(dataDir)` →
  `{ read, update }`. `read` parses `data.json` on every call (a missing file is
  `{ projects: {} }`) and checks the shape. `update(change)` runs read → change
  → write on one promise chain, and the tail is reset with
  `run.catch(() => undefined)`. Writes go to `data.json.<random>.tmp` and are
  then renamed, with `mkdir -p` on the folder first. Unknown top-level keys
  stay. A broken file throws `DataFileError` and is never written.
- `packages/server/src/projectsRouter.ts` (new): the four endpoints, using
  `express.json()`. POST checks that `path` is an absolute string and an
  existing folder, then calls `describeProject` (both outside the queue).
  A repo that is already stored returns the stored record with 200; a new
  one returns 201. DELETE returns 204. Unknown ids return 404. A broken data
  file returns 500 with the parse error and logs it. A bad JSON body returns
  400. Every error body is `{ error }`.
- `packages/server/src/app.ts`: `createApp(webRoot, dataDir)` mounts the
  router. `server.ts` passes `dataDir` through and rewrites the `dataDir`
  comment: created on the first write, one server per folder.
- `packages/server/src/projectInfo.ts`: `describeProject`'s `execSync` now
  pipes git's stderr (`stdio: ['ignore', 'pipe', 'pipe']`). Without that,
  each 400 for a non-repo path also printed `fatal: not a git repository` to
  the server console.
- `AGENTS.md`: the new REST rule (live project state stays on the
  websocket; REST is for commands and for reading stored data), the
  endpoints, the data folder layout, and the one-server-per-folder rule.

### How it was verified

Standalone server: `PORT=3100` (Electron held 3000), with `DATA_DIR` set to a
scratchpad folder and test repos created with `git init` in the scratchpad.

- The list starts empty. Adding this worktree returned 201. Adding its
  `packages/` subfolder, then the main checkout (the same repo), each
  returned 200 with the same single entry.
- A folder that isn't a repo, a path that doesn't exist, a relative path, no
  body, and bad JSON each returned 400 with a message.
- GET of the id returned 200. GET and DELETE of an unknown id returned 404.
  DELETE returned 204, and a second DELETE returned 404.
- Four `POST`s sent at the same time (`&`, three new repos plus an existing
  one) all ended up in the file.
- A hand-added top-level key (`recent`) survived a later write. No `.tmp`
  files were left over.
- A truncated `data.json` gave a 500 on GET and on POST, was logged, and
  was left unchanged. `"projects": []` also gave a 500.
- After a restart, the list was still there and a new POST worked (so the
  queue recovers after a failed update). Removing the data folder and then
  POSTing created it again.
- `/api/health` returned 200. `/projects/abc` returned `index.html` (the SPA
  fallback). `/missing.js` and `/api/nope` returned 404. `/ws` sent a
  `snapshot`.
- `yarn lint --force`, `yarn test` and `packages/web`'s
  `npx tsc -p tsconfig.app.json --noEmit` all pass.

### Decisions

- The stored `path` is the path from the first POST, as given (not
  normalized to the repo root). A later POST from the same repo doesn't
  change it.
- 201 for a new project and 200 for one already stored, so callers can tell
  them apart. DELETE returns 204 with no body.
- `/api/projects` errors are always JSON `{ error }`, including errors from
  `express.json()`. Other `/api` 404s still use Express's default.
- The shape check covers only what the server relies on: an object
  `projects` whose entries each have a string `path`. Anything else gives a
  500, and the file stays untouched.
- I checked the folder with `statSync` before calling `describeProject`, so
  a missing path gets a clearer message than "not a git repository".

### Key findings

- The worktree had no `node_modules`. `npx` quietly used the main
  checkout's packages until I ran `yarn install` (no lockfile change).

### Follow-ups

- File locking (or a lock file) if two servers ever need to share one data
  folder.
- Tests for `dataStore` (queue ordering, failure recovery, keeping unknown
  keys) and for the router, once tests are wanted.
- Web: list and add stored projects on the welcome page; maybe live list
  updates over the websocket.
