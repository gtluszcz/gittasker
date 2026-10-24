---
title: Add project CRUD endpoints to the server
version: 2
status: backlog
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
