# AGENTS.md

Key facts for agents working in this repo. `README.md` covers the tech stack
and basic scripts; this file covers what the code alone won't tell you.

## What gittasker is

A "Control Room" dashboard for **multi-agent workflows**. Each worker
agent runs in its own **git worktree**; git is the single source of truth for
both code and task state. The dashboard watches all worktrees and shows task
progress live, and the tasks on the `origin` remote's branches with them
(below, Remote branches), so teammates with their own clones see each
other's task state without pulling. It only reads the repo, with **one
exception** (the user's
decision, task KxnNpvf7XFpsPbFvpSY7g): while a project is open, it runs
`git fetch` on the `origin` remote (below, Fetching the remote), which
updates the remote-tracking branches in the git folder and never a working
tree, a local branch or the index.

Domain rules (from the original design doc; keep features consistent with
them):

- **Worktree discovery:** worktrees are found with `git worktree list`, so they
  can live anywhere on disk.
- **Remote branches** (task KxnNpvf7XFpsPbFvpSY7g; the user's words: "the
  task does not make sense for me without this 'Reading task files from
  remote branches'"; the goal: two developers, each with their own clone
  and agents, see each other's task state without pulling): besides the
  worktrees, an open project's tasks are read from every remote-tracking
  branch of `origin` (never `origin/HEAD`, never another remote): the
  files in the top-level `tasks/` folder of the branch's tip, with the
  same id rule and parser as a worktree's. They come straight from git's
  objects: nothing is checked out or written. They're read when the
  project is opened (the branches as they are then, without waiting for
  the first fetch) and after every fetch that succeeds, so what a
  teammate pushed to any branch shows after the next fetch, and a branch
  deleted there takes its copies with it. A project with no `origin`
  has none. Which copy of a task is shown is the Latest snapshot rule
  (below).
- **Tasks:** one file per task in `<worktree>/tasks/`. The filename may have any
  extension or none; the task id is the basename without extension
  (`tasks/task_001.md` → `task_001`). Agents write tasks as
  `tasks/<nanoid>.md` with frontmatter and a report; the `task-files` skill
  has the rules (below). Read it before creating or editing a task file.
  Task files are never renamed.
- **Task skills:** the skills for working with tasks live in
  `plugins/gittasker/skills/`, **one copy of each**, as plain skill
  folders that any agent can read, so other projects can use them too
  (`plugins/gittasker/README.md`):
  `task-files` (the format; reading and editing task files),
  `working-on-tasks` (the agent that owns a task), `managing-tasks`
  (turning requests into tasks, the backlog, cancelling) and
  `orchestrating-tasks` (handing tasks to worker agents). **How each
  tool loads them here** (task BwcayRf9XomPbsHcrsrUJ, so a colleague on
  opencode works by the same skills):
  - **Claude Code**, as the `gittasker` plugin: they load as
    `gittasker:<skill>`. The repo is its own marketplace
    (`.claude-plugin/marketplace.json`), and `.claude/settings.json`
    enables the plugin from this checkout (a `directory` source, which
    resolves to the main checkout, also from worktrees), so edits apply
    at the next session start or after `/reload-plugins`.
  - **opencode**, from `.agents/skills`, a committed symbolic link to
    `../plugins/gittasker/skills` (opencode reads a project's
    `.agents/skills` and follows the link; Claude Code doesn't read that
    folder, so nothing is listed twice): they load as `<skill>`, from
    the checkout or worktree opencode runs in, at its next start.
    `.gitignore` ignores only `.agents/worktrees/`; never ignore
    `.agents/skills`, and never put a second copy of a skill there.
  - **Instructions:** `AGENTS.md` is the real file, which opencode
    reads; `CLAUDE.md` is one line importing it, for Claude Code.

  **Other projects** get the skills as the plugin (Claude Code only,
  needs access to this repo) or as copies committed in their
  `.agents/skills` (the user's decision, for a teammate on opencode
  with no access to this repo: "lets go with commited copies", "it needs
  to be in .agents/skills"), made and refreshed with
  `plugins/gittasker/copy-skills.sh`, run from that project (a POSIX
  shell script, no dependencies). A copy has a comment under its
  frontmatter saying it's a copy; the script replaces and removes only
  folders with that comment, so a refresh follows added and removed
  skills and leaves the project's other skills alone. A Claude Code
  user there links `.claude/skills` to `../.agents/skills` themselves
  and keeps the link out of git (the user's words: "if one uses claude
  he should create his symlink and ignore .claude"). The README has the
  steps and what was checked in each tool.
  The skills are for any project and any agent: keep gittasker-only
  details here, not in them, and keep them tool-neutral (a step that
  depends on the agent's tool says what to do in any, naming Claude
  Code's or opencode's feature only as an example; they name each other
  by bare names). **After editing a skill:** `claude plugin validate .`
  (warnings about `version`, a license and an icon only matter for
  Anthropic's public directory; `version` is left out on purpose, so
  every commit is an update); if opencode is at hand, `opencode debug
  skill` here lists the four from `.agents/skills`; after changing the
  script, run it against a scratch git repo; and tell the user the
  copies in other projects need a refresh (they change only when
  someone runs the script there and commits).
- **This repo's task conventions** (what the skills leave to the project):
  `areas` are `filesystem`, `server`, `web`, `app`, and `repo` for work
  outside the packages. **Tags** (v7, below): there's no fixed list; the
  tags in use are the vocabulary (the `managing-tasks` skill has the
  command that lists them with counts), the first ones come with new
  tasks, and every new tag needs the user's approval. Tags are added with
  caution, mainly for recurring themes among tasks (a product area, a
  feature domain), never for one-off topics (the user's review decision
  on PR #38). The user decides
  which requests become tasks;
  changes they ask the main session to make directly (tooling, docs,
  skills) don't need one. Work on tasks is usually done by worker agents
  that an orchestrator starts (`orchestrating-tasks`). The project's checks
  are under "Verify before finishing" below. An orchestrator doesn't rerun
  them on a worker's branch or on `main` after a merge, unless there's a
  reason (`orchestrating-tasks`, "Rerunning the checks"); when it does,
  it runs `yarn lint --force` and `yarn test --force`, so Turbo doesn't
  reuse the worker's cached results.
- **Task file format versions** (`packages/filesystem/src/taskFile/`;
  how they're read is the next point): a new version is needed only when a
  feature must store something tasks don't hold yet. Only the user decides this: never add a version or change the format
  without the user's explicit permission. v3 added `updatedAt` (required;
  exactly `new Date().toISOString()`), set by whoever edits the file on
  every edit. v1 and v2 files migrate with the fixed `updatedAt`
  `VERSION_3_INTRODUCED_AT` (`2026-10-25T09:59:31.862Z`, when v3 was
  introduced, chosen by the user), so it's never empty. v4 added fields
  for agents, so they can work from the frontmatter without reading task
  bodies (the user's request): `summary` (required; the goal, then what
  came out of it), and the optional `areas` (packages touched), `related`
  (connected task ids) and `pr` (PR number). Older files migrate with an
  empty summary, empty lists and no PR. Every task in this repo was
  upgraded to v4 when it was introduced (the user's one-off decision, v1
  files included). v5 added the required `type`: `feature`, `chore` or
  `fix` (`TYPES`; the user's request). Older files migrate as `feature`.
  This repo's files were **not** upgraded to v5 (the user's decision). v6
  added the required `createdAt` (the user's request; same form as
  `updatedAt`), set once when the file is created (equal to that first
  `updatedAt`) and never changed. It isn't checked against `updatedAt`.
  Older files migrate with `GITTASKER_FIRST_COMMIT_AT`
  (`2025-11-20T09:19:47.000Z`, the time of this repo's first commit,
  chosen by the user; a constant, never read from git). The first v6 file
  was qiefWEAOkVmyHw32jtUpy, the task that added it. v7 added the
  optional `tags` (the user's request: grouping
  tasks by the lasting part of the product they're about, chosen over
  parent tasks because a tag never ends): a one-line list like `areas`,
  each tag lowercase letters and digits, words joined by single hyphens
  (`TAG_PATTERN`, e.g. `card-subtitle`), so a tag can't be spelled two
  ways; any other tag, or a `tags` that isn't a list, makes the file
  unparsable. A repeated tag is dropped, keeping the first. Older files
  migrate with no tags (`tags` in a v6 file is ignored). The first v7
  file was UMc5Z47vJhBxKJ9Cm3lA3, the task that added it, with no tags.
  The current version is **8**, which adds the **required** `blockedBy`
  (the user's request, so chains of tasks that depend on each other are
  in the frontmatter): the ids of the tasks that must be `finished`
  before this one can be worked on, a one-line list like `related`,
  `blockedBy: []` for none. A v8 file without it can't be parsed, nor one
  with an entry that isn't a task id (`TASK_ID_PATTERN`: letters, digits,
  `_` and `-`, so nanoids and names like `task_001` fit, but not `x.md`, a
  path or a title; a default of task a1YddpI18kVoJnIweIRyO) or a
  `blockedBy` that isn't a list; a repeated id is dropped, keeping the
  first. Whether the ids exist or form a cycle isn't checked (one file
  can't know). Older files migrate with an empty list (`blockedBy` in a
  v7 file is ignored). **`related` vs `blockedBy`** (the user's words):
  `related` is "a pointer for humans and AI to understand that those
  tasks are loosely coupled and it can be useful to read the other one
  while implementing"; `blockedBy` means "there is no point, or it's
  straight up impossible, to implement this task while the other is not
  finished yet". An id may be in both, but a blocker doesn't have to be
  in `related`. This repo's files are **not** upgraded, tagged or given
  blockers in bulk (the user's decision): an agent that edits a v2 to v7
  file upgrades it to v8 in the same edit, with its blockers (or `[]`)
  and, for v2–v6, the tags that fit, if any (and, for v2–v5, `createdAt`
  set to the v6 constant; for v2–v4, its real type; for v2/v3, the v4
  fields too), and v1 files stay v1. The first v8 file was
  a1YddpI18kVoJnIweIRyO, the task that added it, with no blockers.
- **Reading task files** (`packages/filesystem/src/taskFile/`, built on
  zod, task 4xDK3Xqv8c7Ibvs4no8vq; the user's design): `parseTaskFile`
  (`parseTaskFile.ts`) is the one entry point. It splits off the
  frontmatter, parses it as YAML, tries every version's schema from v1
  (each schema's `version` is a `z.literal(n)`, so only the declared
  version's can match), then migrates the result to the latest version.
  `versions.ts` has one `z.object` schema per version (`contentV1` …),
  listing all its fields in the order they're checked, its type
  (`z.output`), `VERSIONS` and `Content` (the latest, what other packages
  use). The body goes in as `description`; fields a version doesn't have
  are ignored. `fields.ts` has the shared field schemas, one per field
  whose form never changed (the user's rule), with `STATUSES`, `TYPES`
  and the patterns; a version that changes a field's form writes the new
  form inline in its own schema. Each field schema carries its own short
  error messages (`Missing title`, `Invalid status: "done"`), never
  zod's; a file breaking several rules gets the first field's, and a
  file declaring a known version gets that version's error (the one
  schema whose `version` matched), while a missing, malformed or unknown
  version is reported before anything else. `migrations.ts` has the pure
  migrations, `migrateVn`: version n → version n + 1 | `Error`, with the
  fixed values they fill in, and `migrate`, which chains them. **Adding
  a version:** its schema in `versions.ts` (reusing the shared fields),
  added to `VERSIONS` and `Content`, its migration from the previous
  version and a `case` in `migrate`, and tests (`parseTaskFile.vi.test.ts`,
  `migrations.vi.test.ts`). The rewrite on zod was checked against the
  old hand-written parser: every task blob in git history and every
  checkout's task files, plus about 130,000 variants of them, parsed to
  the same results and the same error messages.
- **Scan task frontmatter first:** for an overview of the tasks, agents
  print every task's frontmatter (the command is in the `task-files` skill)
  and read a task's body only when they need its details. The dashboard
  doesn't show the v4 fields yet.
- **State-as-logs:** agents write unique files rather than sharing one state
  file, so there are no merge conflicts; history lives in git commits.
- **Latest snapshot:** if the same task file exists in several worktrees, the
  dashboard shows one copy. **A copy that can't be parsed always wins** (the
  user's decision: it's usually the one being edited); otherwise the newest
  `updatedAt` wins. Ties (several broken copies, or equal `updatedAt`, e.g.
  v1/v2 copies, which all share the migration constant) go to the worktree
  path that sorts first. File modification times aren't read at all: a new
  worktree's checkout gives every file a fresh one, while `updatedAt`
  travels through git with the content. Any real v3+ edit is later than the
  constant, so an upgraded copy beats a stale v2 checkout. Implemented in the
  web (`web/src/projectSelectors.ts`, `selectProjectTasks`).
  **Copies on the remote's branches join the contest** (the orchestrator's
  defaults, not yet the user's decisions): the newest `updatedAt` wins
  across worktrees and remote branches. On equal `updatedAt` a worktree
  copy wins over a remote one (nearly every task on `origin/main` equals
  the local copy, and only a local copy has a file to open); among remote
  copies, the branch name that sorts first. "A copy that can't be parsed
  always wins" is for worktree copies only, since its reason is that the
  copy is being edited: a remote copy that can't be parsed never beats a
  copy that parses or any worktree copy, so it's shown only for a task
  whose remote copies all fail to parse and that no worktree has. It's
  done in two steps, which give the same result as one contest: the
  server picks one copy per task among the remote's branches
  (`selectRemoteTasks` in `filesystem/src/remoteTasks.ts`: the newest
  that parses, else an unparsable one, ties to the first branch by
  name), and the web shows it instead of the worktrees' winner only when
  no worktree has the task, or both parse and the remote one is newer
  (`remoteWins` in `selectProjectTasks`). Both steps are tested with
  made-up copies.
- **Drafts and the final branch** (task xwQdx5wrWvpcSdpbPoEmr; the
  user's words: "Finalised tasks are the ones that have at least one copy
  on master", then "i think we should change naming: 'finalised' to
  'draft'"): a task is a **draft** when no copy of it is on the project's
  **final branch**, whichever copy the board shows for it. A copy is on
  the final branch when it's in a worktree that has that branch checked
  out (the files on disk, like every worktree copy, so committed or not,
  pushed or not; the user's words: "local main is finalised as well even
  if not pushed") or at the tip of `origin`'s branch of that name, as of
  the last fetch. A copy that can't be parsed still counts; a worktree on
  a detached HEAD is on no branch; a local final branch no worktree has
  checked out isn't read (then only `origin`'s copy counts). The final
  branch is one name per project (the user's words: "a branch chosen as
  final, 'main' or 'master' by default"): `main`, or `master` when the
  project has no `main`, `main` with neither, where "has" means a local
  branch or a branch on `origin` (`filesystem/src/finalBranch.ts`,
  `FINAL_BRANCH_CANDIDATES`, `chooseFinalBranch` and `readFinalBranch`,
  the one place the names are; tested, also against real temporary
  repos). Choosing it in the UI isn't built: a setting would replace
  `readFinalBranch`'s result. Being a draft never changes which copy is
  shown (Latest snapshot, above): a task on `main` whose newest copy is
  on its task branch shows that copy and isn't a draft. It's live: a
  task stops being a draft when its file appears on the final branch (a
  merge into the main checkout, a checkout of the final branch, a fetch).
  A project with no `origin` goes by its worktrees alone. What the
  dashboard does with it: the board's Draft filter, on for new panes, and
  striped cards (below, Filters and Draft cards).
- **Relay model:** one agent per task. The next agent creates a worktree from
  the previous agent's branch and continues.

## Architecture

```
filesystem ──▶ server ──(websocket)──▶ web
                  ▲                     ▲
                  └──────── app ────────┘
```

- **`filesystem`**: pure Node. `Project` watches `<git-common-dir>/worktrees`
  and syncs `Worktree`s; each `Worktree` watches its `tasks/` folder; each
  `Task` watches its file. All three are typed `EventEmitter`s; `Project`
  re-emits `worktree.*` and `task.*` events. Call `unwatch()` to stop.
  **A worktree reports its branch** (the user's words: "worktree should
  report which branch its on"): `Worktree.branch` (`main`, `tasks/abc`;
  `null` on a detached HEAD or when git can't say), read with `git
  symbolic-ref` when the worktree is found and again whenever the `HEAD`
  file in the worktree's git folder changes (`git rev-parse
  --absolute-git-dir`: `<repo>/.git`, or `<repo>/.git/worktrees/<name>`
  for a linked one; the folder is watched, since git replaces the file),
  so it follows a checkout. A change is the worktree's `branch.changed`
  event, re-emitted by `Project` as `worktree.changed`. Tested against a
  real temporary repo.
  The remote's branches aren't watched (they change only on a fetch) but
  read on demand, in `filesystem/src/remoteTasks.ts`:
  `createRemoteTaskReader(cwd)` gives `read()`, the `RemoteBranch`es
  (`origin/<name>`, with their `RemoteTask`s: `id`, `path` in the repo,
  `content`) as the repo has them now. It takes a fixed number of git
  processes however many branches there are: `git for-each-ref` for the
  branches, then `git cat-file` in batch mode for each branch's `tasks`
  tree id, the trees not seen yet (parsed from their raw form), the sizes
  of the files not seen yet and their contents. The reader remembers
  trees and parsed files by git object id, so a folder or file that
  hasn't changed, or that branches share, isn't read or parsed again; a
  read with nothing new is two short git calls (about 25ms on this repo;
  the first read of its 69 task files about 90ms). Reads run one at a
  time. Only regular files directly in `tasks/` count (no subfolders,
  symlinks or submodules), the first by name when two share an id. A
  branch with no `tasks` folder has no tasks; a file over
  `MAX_REMOTE_TASK_BYTES` (1,000,000) isn't loaded, and it, a binary
  file or any other non-task file is one unreadable copy. Tested against
  real temporary repos.
- **`server`**: Express + `ws` on one HTTP server. `startServer(options)`
  returns `{ port, close }`. `port: 0` picks a free port, and the returned
  `port` is the real one. `webRoot` is a built `web/dist/<target>` folder
  served statically at `/` (`undefined`: API only). The server watches
  nothing at startup (there's no `PROJECT_PATH`): live data flows over
  the websocket at `/ws?project=<id>`, for a stored project's id. Each
  connection gets that project's `snapshot` (the project, a `ProjectDto`
  `{ id, name, githubUrl, finalBranch }`, its worktrees, each a
  `WorktreeDto` with its `path`, `branch` and tasks, the remote's tasks
  and its fetch state) first,
  then one message per event of that project only. Besides the web files,
  HTTP has `/api/health` and `/api/projects` (below); any other page path
  (no file extension, not under `/api` or `/ws`) gets `index.html`, the SPA
  fallback in `app.ts`. **REST rule:** the live state of the watched project
  (worktrees, tasks, the remote's tasks, the fetch state) stays on the
  websocket. REST is for
  commands (writes, "fetch now") and for reading stored data, such as the
  project list.
- **Stored projects (`/api/projects`, `server/src/projectsRouter.ts`):**
  `POST { path }` adds a project (201; 200 with the stored one if its repo is
  already there; 400 if the path isn't an absolute folder inside a git repo),
  `GET` lists them, `GET /:id` gets one, `DELETE /:id` removes one (204);
  unknown ids are 404. Bodies are `ProjectRecordDto` (`{ id, path }`) and
  errors `ApiErrorDto` (`{ error }`), in `server/src/api.ts` (shared with
  `web`, so no Node imports). The id is `describeProject`'s, so every
  worktree and subfolder of a repo is one project. No update endpoint: a
  different path is a different project. Deleting a project doesn't
  disconnect pages that are watching it.
- **Watching (`server/src/websocket.ts`, `server/src/projectRegistry.ts`):**
  `websocket.ts` looks the `project` id up in the data store and hands the
  connection to the registry. The registry keeps one `Project` (filesystem
  watcher) per id, shared by all of that id's connections: `acquire(id,
  path, client)` starts it for the first connection and returns the
  snapshot; `release(id, client)` (on socket close) stops it **at once**
  when the last one leaves (no grace period, so a page reload stops and
  restarts the watcher). It logs `Watching project <id> at <path>` and
  `Stopped watching project <id>`. `close()` stops every watcher. A socket
  the server refuses is closed with a `CloseCode` from `messages.ts`
  (shared with `web`): `4400` no `project` parameter, `4404` unknown id,
  `4500` can't watch it (the reason says why, e.g. the folder is gone).
- **Fetching the remote** (task KxnNpvf7XFpsPbFvpSY7g, the user's words:
  "write the code for fetching every 60 seconds"; step one of a plan for
  the dashboard to read task files from remote branches, so two developers
  see each other's tasks without pulling; step two, reading them, is the
  next point). While a project is
  watched, the server keeps its `origin` remote fetched, with the
  watcher's lifetime: the registry starts a `FetchSchedule` with the
  watcher and stops it with it, so one schedule per project however many
  pages have it open, and none for a project nobody has open. A project
  with no `origin` (`projectOrigin` in `projectInfo.ts`, read when
  watching starts) has no schedule: its fetch state is `null`, and the
  page shows no fetch controls.
  - **The schedule** (`server/src/fetchSchedule.ts`, `createFetchSchedule`,
    pure and tested with fake timers; it knows nothing of git): the first
    fetch starts at once (opening the project doesn't wait for it: the
    first snapshot says it's running), and each next one 60 seconds
    (`FETCH_INTERVAL_MS`) after the previous one **ended**, whether it
    succeeded or not. One fetch at a time. `fetchNow()` fetches at once
    and so restarts the 60 seconds; while a fetch runs it does nothing.
    `stop()` (the last page left, or the server closes) starts no further
    fetch, aborts a running one through its `AbortSignal` and reports
    nothing more.
  - **The command** (`server/src/gitFetch.ts`, `gitFetch`, tested against
    real temporary repos): `git fetch --prune --no-recurse-submodules
    origin` in the project's stored folder, with the remote's configured
    refspec, so branches deleted on the remote go away locally. It's
    stopped after 30 seconds (`FETCH_TIMEOUT_MS`) and then counts as
    failed. It runs in its own process group, and a timeout or a stop
    kills the group, so the ssh it started doesn't live on. A failure's
    reason is git's stderr (at most 2,000 characters), or "Timed out
    after 30 seconds". Git's own auto maintenance after a fetch is left
    on.
  - **It never asks for anything** (a password, a passphrase, a host
    key): no stdin and `GIT_TERMINAL_PROMPT=0`; `GIT_ASKPASS` and
    `SSH_ASKPASS` empty, `core.askPass` emptied and
    `SSH_ASKPASS_REQUIRE=never`, so no askpass window;
    `GIT_SSH_COMMAND` is the user's own ssh command (theirs from the
    environment, else `core.sshCommand`, else `ssh`) plus `-o
    BatchMode=yes`; `GCM_INTERACTIVE=never` for Git Credential Manager.
    If git would have to ask, the fetch fails with git's reason. Keys an
    ssh agent holds and credentials a helper gives without asking still
    work. Don't add workarounds for a host that can't reach the user's
    keys: failing cleanly is the rule.
  - **Its state** is `FetchStateDto` (`messages.ts`): `running`,
    `lastSuccessAt` (when the last successful fetch ended, ISO; `null`
    until one has since the project was opened: earlier fetches, or ones
    made outside gittasker, don't count) and `error` (why the last
    finished fetch failed; `null` after a success; it stays while the
    next fetch runs). It's in the `snapshot` (`fetch`, `null` with no
    `origin`), so a reload or a reconnect shows it at once, and every
    change is a `fetch.changed` message to all the project's pages.
    Nothing is stored: a project watched again starts afresh.
  - **Fetch now** is `POST /api/projects/:id/fetch` (no body; the
    registry's `fetchNow(id)`): 202 with an empty body once the fetch has
    started or one was already running (the outcome comes over the
    websocket), 404 for an unknown id, 409 with an `ApiErrorDto` when no
    page has the project open or it has no `origin`.
- **The remote's tasks on the wire** (`server/src/projectRegistry.ts`;
  above, Remote branches): for a watched project with an `origin` the
  registry keeps a `RemoteTaskReader` and the last list it gave, as
  `RemoteTaskDto[]` (`{ branch, task, onFinalBranch }`, `branch` as git
  shows it, `origin/tasks/abc`; `task` a `TaskDto` whose `path` is the
  file's path in the repo; `onFinalBranch`: whether the task has a copy,
  this one or another, parsed or not, on `origin/<final branch>`,
  `tasksOnBranch` in `remoteTasks.ts`, which is all the page learns of
  the copies that weren't picked): **one copy per task**, the one `selectRemoteTasks`
  picked, not every branch's copy, so the list is about as large as one
  worktree's tasks however many branches there are (about 650KB for this
  repo). It reads when the watching starts, without holding up the first
  snapshot (whose `remoteTasks` is then still empty: the page shows the
  worktrees' tasks at once and the remote's a moment later), and after
  every successful fetch, inside the schedule's fetch, so a fetch counts
  as running until what it brought has been read. Whenever the list
  differs from the last one sent, every page gets the whole list again
  as a `remote.changed` message (no per-task messages: it changes at
  most once per fetch); a later snapshot has the current list. A read
  that fails is logged and keeps the last list. Nothing is read after
  the watching stops.
- **Branches on the wire** (above, Drafts and the final branch): a
  worktree's branch is `WorktreeDto.branch`, in the snapshot and in
  `worktree.added`, and a change of it is a `worktree.changed` message
  (`{ worktreePath, branch }`). The project's final branch is
  `ProjectDto.finalBranch`, which the registry reads when it starts
  watching, like `githubUrl`: a project that gets a `main` later shows it
  after the next watch (e.g. a page reload). The remote's part is
  `RemoteTaskDto.onFinalBranch`.
- **Data folder (`dataDir`):** `server/src/dataStore.ts` keeps
  `<dataDir>/data.json`: `{ "projects": { "<id>": { "path": "…" } } }`.
  Other top-level keys are kept when it's rewritten. The folder and file are
  created on the first write; a missing file means no data. There's no
  cache: every request reads the file, so hand edits aren't lost. Writes are
  atomic (temp file + rename), and `update(change)` runs read → `change` →
  write one at a time on a promise chain, so concurrent requests don't lose
  changes; `change` must be synchronous (do slow work such as
  `describeProject` before `update`). A file that can't be parsed is a 500
  naming the problem (and logged) and is never overwritten. **Only one
  server per data folder:** the queue covers one process, and there's no
  file locking, so two servers on one folder can overwrite each other. The
  defaults keep them apart (Electron: `userData`; standalone:
  `~/.config/gittasker`). The `dashboards` folder in Electron's `userData`
  is the app's, not the server's (below, Dashboard setup).
- **The server's host interface:** `ServerOptions` (`server/src/server.ts`)
  is everything a host provides: `port`, `webRoot` and `dataDir` (the folder for the server's own files, above). Each host has a
  thin entry file that builds the options, starts the server and reports on
  it; the server code is the same for both:
  - standalone, `server/src/index.ts`: options from env vars, logs to the
    console, stops on `SIGINT`;
  - Electron, `app/src/server.electron.ts`: runs in a `utilityProcess`, gets
    the options from `main.ts` as its first message and replies over
    `process.parentPort`. The messages are typed in `app/src/serverProcess.ts`.

  The `server` package never depends on Electron.
- **Project id:** `server/src/projectInfo.ts` derives the project's `id` (the
  first 12 hex chars of a SHA-256 of the git common dir's real path) and
  `name` (the repo folder's name) from a project's path. The id is the same
  across restarts and for every worktree and subfolder of the repo.
  `projectOrigin` reads the `origin` remote's URL (`git remote get-url
  origin`; `null` with none), which the registry uses for the fetching
  (above) and for `ProjectDto.githubUrl`: `https://github.com/owner/repo`, or
  `null` with no `origin` or one not on github.com. The conversion is
  `githubUrl(remote)` in `server/src/githubUrl.ts` (no Node imports, so the
  web can use it too; tested in `githubUrl.vi.test.ts`). Only `origin` and
  only github.com for now. The registry reads it when it starts watching,
  so a changed `origin` shows after the next watch (e.g. a page reload).
- **`server/src/messages.ts`**: the wire types (`ServerMessage`,
  `ProjectDto`, `TaskDto`, `WorktreeDto`, `RemoteTaskDto`,
  `FetchStateDto`) and the websocket's `CloseCode`s.
  They're shared with `web`, so this file must not import anything
  Node-specific.
- **`web`**: React + Tailwind + TanStack Router (code-based routes in
  `web/src/router.ts`, browser history; pages in `web/src/pages/`, kept apart
  so React hot reload works). Routes: `/` (welcome) and
  `/projects/$projectId` (dashboard). **REST data goes through TanStack
  Query:** `web/src/projectsQuery.ts` holds the page's one `QueryClient`
  (module level, like the router), the shared query options
  (`projectsQuery`: key + fetcher) and the `fetch` helpers, whose errors are
  `ApiError` with the server's `ApiErrorDto.error` as the message.
  `index.tsx` wraps the app in `QueryClientProvider`, and the router context
  is `{ projectStores, queryClient }`. Loaders and components use the same
  query options, so a fetch is never duplicated (`ensureQueryData` is
  deprecated: use `queryClient.query({ ...options, staleTime: 'static' })`).
  **The welcome page is REST only:** it opens no websocket, so hover
  preloads of `/` are safe. Its loader starts the project list without
  awaiting it, the page shows loading, error and empty states with
  `useQuery(projectsQuery)`, as one small centered inset grouped list (one
  row per project, opening `/projects/<id>`). "Add project…" (the list's
  last row) calls `window.native.pickFolder()`, then a mutation that
  `POST`s the path, invalidates the list on success and shows the server's
  error under the list. Each row's "Remove" button (a sibling of the row's
  link, so it never opens the project) asks with `window.confirm`, then
  `DELETE`s it (`removeProject`); that only changes the stored list and
  removes the project's saved dashboard setup from this host (below,
  Dashboard setup), nothing else on disk. A stored project has no name, so
  the list shows the
  path's last segment (`projectName`). The websockets
  live outside React in `web/src/projectStore.ts`: one store per project id,
  each with its own socket to `/ws?project=<id>`, keeping a live copy of the
  project and worktrees and reconnecting every second, except after a
  `CloseCode` (then `status` is `failed` and `ready` rejects with a
  `ProjectStoreError`). The page's one registry, `projectStores`
  (`get(id)` returns or creates a store, `release(id)` closes and drops
  it), is the router's context; a hot reload closes the previous module
  copy's stores through `import.meta.hot.data`. The project route's loader
  `get`s its store, awaits `ready` (`4404` → `notFound()`, other codes →
  `ProjectError` with the server's reason) and returns the store. Leaving a
  project closes its socket, so the server stops watching it. **TanStack
  runs `onEnter`/`onStay`/`onLeave` per route, not per match:** going from
  one project to another is `onStay` with the new params. So `onEnter` and
  `onStay` call `releaseAllExcept(projectId)` and `onLeave` calls
  `releaseAll()`. Chrome's back/forward cache keeps a left page's sockets
  open, so `pagehide` releases every store and a `pageshow` from that cache
  reruns the loaders (`router.invalidate()`). The route has
  `preload: false` (a hover preload would connect without entering the
  route) and `gcTime: 0` (no cached loader data holding a released store).
  Components read live state with `useProject` (`useSyncExternalStore` on
  the loader's store) or derived state with `useProjectSelector(selector)`.
  **Selectors** live in `web/src/projectSelectors.ts`, built with
  `reselect`'s `createSelector` on `state.worktrees`,
  `state.remoteTasks` and the project's final branch (immutable, so the
  result keeps its reference until they change; a selector passed
  to `useProjectSelector` must be memoized like this, or React loops):
  `selectProjectTasks` (each task once, the Latest snapshot rule, with
  where its copy came from, its `source`, a `TaskSource`: `{ kind:
  'worktree', path }` or `{ kind: 'remote', branch }`, and whether it's a
  draft, `draft`, from `selectFinalBranchTasks`: the ids of the tasks
  with a copy in a worktree on the final branch or marked `onFinalBranch`
  by the server; the one place a draft is decided, for the filter and
  the cards) and `selectBoardTasks` (the parsed tasks,
  newest `updatedAt` first, then by id, plus the unparsable files, by id;
  each board pane filters them, below, outside the selectors). Status labels and
  colors, and type labels, order (`TASK_TYPES`) and icons, are in
  `web/src/taskStatus.ts`. **Pane screen** (the user's request, like
  Blender's editor areas): under the slim top bar (below, Auto / Light /
  Dark), the project page is a screen of panes
  (`web/src/components/PaneScreen.tsx`) filling the rest of the window
  edge to edge: no padding around or between panes, no rounded corners,
  panes set apart only by 1px `separator` lines (the user's decision).
  The only gray lines on the page are the pane edges: the dividers
  between panes and the top bar's line above them. Nothing inside a pane
  draws a line as pane chrome (no rule under the header or the controls
  row; the user's decision); controls keep their own looks.
  Each pane shows a view picked in its own header and scrolls its own
  content, never the page. The
  arrangement is a binary tree (`web/src/paneTree.ts`, pure and tested):
  a split divides its space side by side (`row`) or stacked (`column`) at
  a `ratio`, its sides panes or further splits. **The pane frame**,
  the same for every view (the user's decision): two compact rows, then
  the view's content. First the pane's header, with nothing
  view-specific: the view picker (a `DropdownMenu`) on the left and three
  buttons on the right. Then, on its own line at every pane width, the
  view's controls row (for Board, the board toolbar), which a view
  supplies by rendering it inside `PaneToolbar` (a portal into the row;
  the row is left out for a view with none). The three buttons are split
  side by side, split stacked (the new pane, right or
  below, starts as a copy of the split one, view and settings; disabled
  with a tooltip when the halves wouldn't fit the minimum size) and close
  (the sibling, a pane or a whole split, takes the space, and the focus
  goes to its pane nearest the closed one; disabled for the last pane).
  The 1px lines between panes are the dividers (`role="separator"`, the
  window splitter pattern; `z-10`, with an invisible grip reaching 4px
  into the panes on both sides, and a 3px blue line on hover, focus and
  drag): drag them, or focus one and use the arrow
  keys along its split (16px, 64px with Shift), Home and End;
  `aria-valuenow` is the first side's share in percent. Panes keep a
  minimum size (`PANE_SIZES` in `web/src/paneScreen.ts`: 288×160px, a
  board column plus padding) while the screen has room; when it doesn't
  (a narrow window), `layoutPanes` shrinks the panes in proportion to
  their minimums instead, so the page never scrolls sideways. The stored
  `ratio` stays as dragged, so a wider window gives it back. Every pane
  and divider is laid out by `layoutPanes` for the screen's measured
  size (a `ResizeObserver`, applied with `flushSync` so panes don't lag
  a window resize) and absolutely positioned, all siblings in one list
  in reading order: splitting or closing never remounts another pane, so
  panes keep their scroll, focus and open menus. **Views**
  (`web/src/paneViews.ts`): each is defined once in `PANE_VIEWS` (its
  `name` in the picker, its `initialState` and its `Component`, which
  gets `state` and `setState`), so **adding a view is one entry there**
  plus its component (shown in task ZgOxmWCUqcGOgzpjaWDtK's report with a
  temporary Task list view). The views, in the picker's order: Board
  (`web/src/components/BoardView.tsx`) and Graph
  (`web/src/components/GraphView.tsx`, below). A pane keeps its view's
  state in
  the tree; picking another view starts that view afresh. **The screen's
  state** (arrangement, views, every pane's settings) is the current
  profile's, in the project's dashboard setup (below), shared through
  `PaneScreenContext` (`usePaneScreen()`). All panes read the same project
  store, so splitting opens no connection. The theme picker stays global.
  **Dashboard setup** (task AjszYbA6DjtCCb2sHlAi0, the user's words:
  "After opening the project I want it to look, all the panes and filters
  set, exactly the same as the last time I was using it"; it reversed
  "never stored"): opening a project brings back its panes, split ratios,
  views and every pane's settings, after navigating, a reload or a
  restart. The theme stays unsaved, and so do an open task dialog and a
  board's scroll position (the Graph's pan is pane state, so it's saved).
  `web/src/dashboardSetup/`:
  - **The flow:** the project route's loader, after the first snapshot,
    reads the setup (`readSetup`: `window.native.readDashboard`, then
    `loadSetup`, which never fails). `Dashboard` mounts
    `PaneScreenProvider` keyed by project id, so another project starts
    from its own setup and nothing carries over. It holds a `SetupStore`
    (`setupStore.ts`, tested) in `SetupStoreContext` (`useSetupStore()`),
    outside React state so a change is there at once, also for a save
    while the page goes. The profile on screen is a `ScreenStore` of its
    own, in `PaneScreenContext` (below, Profiles). `usePaneScreen()` reads
    it with `useSyncExternalStore`; every change through its `setScreen`
    is a save 300ms after the last change (`SAVE_DELAY_MS`), written only
    if the text differs. A save writes the whole setup, every profile
    with it, which stays cheap: one project's file, a few kilobytes per
    profile. Opening writes nothing. Leaving the project (the provider's
    layout effect's cleanup, which runs before the views') and `pagehide`
    save at once (`flush`). The store lives in the provider, not in a
    module, so a hot reload needs nothing special.
  - **Held-back changes:** the Graph's pan and zoom stay out of the screen
    while they change, on purpose (200ms, above and below), so a pinch or
    scroll renders and saves nothing. A view that holds a change back
    registers `useBeforeSave(commit)`: `flush` and a change of profile
    run it first, so a pan just before closing or switching isn't lost.
    Hover is the `Edges` component's own state, and never reaches the
    store.
  - **Profiles** (task Gq1xj1vxSQE8dmoN6fazf, the user's words: "Profiles
    are per project saves of the dashboard state"): a project has named
    saves of its dashboard, one on screen. A profile holds one whole
    screen (the pane tree, so its panes, views and every pane's settings)
    and nothing else; the theme isn't in it. There's always `Default`,
    first (`DEFAULT_PROFILE`; it can't be removed), and the others follow
    in the order they were added. A name is unique in its project,
    ignoring case, and is what a profile is known by (the stored `current`
    is a name). Renaming doesn't exist. The rules are pure, in
    `profiles.ts` (tested): `profileNameProblem` (trimmed, not empty, not
    taken; the text says why, for the user), `switchedTo`, `withProfile`,
    `withoutProfile`, `withScreen`. **Switching** (`SetupStore.switchProfile`; the user's
    words: "any changes before switch should be saved to the old profile
    then the switch"), in this order, synchronously: the old `ScreenStore`'s
    `beforeSave` commits run, so what views hold back is in the old
    profile; `current` changes; a new `ScreenStore` opens; one save at
    once, which holds both, since all the profiles are one document.
    `addProfile` is the same, the new profile a copy of the screen as it
    is then, committed changes included, like a split pane is a copy of
    its pane; removing the current profile shows Default, and what it held
    back goes with it. **Nothing of a profile can reach the next one:**
    each screen on show has its own `ScreenStore`, and a retired one
    ignores every `setScreen` (pane ids repeat between profiles, so a late
    write from a timer would otherwise land in the wrong one) and its
    commits are never run again. `ProfilePaneScreen`
    (`PaneScreenProvider.tsx`) keys the whole `PaneScreen` by the
    `ScreenStore`'s `id`, so switching is a new screen, like opening the
    project: unlike a split, nothing of the old panes survives (open
    menus, a task dialog, a view's `useState`, its timers). The switcher
    and the top bar sit outside that key. The switcher
    (`web/src/components/ProfileSwitcher.tsx`) is a `DropdownMenu` in the
    top bar's `end` slot, next to the theme picker, only on a project's
    page: a button with the current name (at most 12rem wide, cut short,
    the whole name on hover), then the profiles (`menuitemradio`, the
    current one checked), each but Default with a remove button, and
    "Add profile…". Removing asks with `window.confirm`. Electron has no
    `window.prompt`, so the name is asked for in a small native `<dialog>`
    (`ProfileNameDialog`): a name that's refused is explained under the
    box and the dialog stays; Escape, Cancel or a click on the backdrop
    leaves it. The focus goes back to the switcher.
  - **Stored format** (`versions.ts`, `migrations.ts`, `parseSetup.ts`;
    not the task files' format, but the same rules): a project's setup is
    a JSON document of its own, `{ "version": 3, "current": "Planning",
    "profiles": [{ "name": "Default", "screen": <the pane tree> }, …] }`
    (one version per document, the user's decision; nothing else has a
    version, a profile included), one zod schema per
    version with `version` a literal, `VERSIONS`, `Content` (the latest)
    and `LATEST_VERSION`. `parseSetup(text)` tries every schema from the
    oldest (`parseVersioned`, which knows no format, so its tests run a
    made-up chain of versions) and migrates to the latest
    (`migrate`, pure). Version 1 was `{ "version": 1, "screen": <the pane
    tree> }`; `migrateV1` makes that screen the Default profile, on
    screen. Version 2 had a Graph pane's `links` (direction, a depth per
    kind of link, two rules); `migrateV2` replaces them with `blockers`
    at the start (`{ down: 'all', up: 'off' }`, a fixed value there),
    keeping the rest of the pane, in every pane of every profile. A
    migrated
    setup isn't written back: the next save writes the latest version.
    The schemas of versions 2 and 3 also hold the profiles' rules: Default
    first, names unique ignoring case, `current` one of them. A screen's
    and a profile list's schemas are built from their panes'
    (`storedScreen`, `storedProfiles`), so a version that changes a pane
    writes only that pane's schema. `parseSetup.ts` and
    what it imports stay free of the page's code, since Electron's main
    process bundles them (below, Unreadable data); `serializeSetup` is in
    `profiles.ts` for that reason.
    **A schema checks the shape only.** Names that come and go are
    plain strings there: board field ids and subtitle items are checked
    afterwards by `restoreScreen` (`restoreScreen.ts`), which drops the
    ones that are gone (a grouping field falls back to the start's, a
    filter on a gone field or left with no group is dropped), so **adding
    a board field, a filter-only field or a subtitle item needs no new
    version** (the Draft filter came without one: a setup saved before it
    opens with the filters it had, none included, and an older build
    drops a `draft` filter it doesn't know). Task ids and
    open-ended groups are kept as they are: a gone root shows the usual
    empty state, a filter or closed column for a group with no tasks does
    nothing. **Adding a view needs a new version** (its state needs a
    schema, or an older build can't read the setup); the round trip test
    in `parseSetup.vi.test.ts` fails for a view with no schema. **Changing
    a pane's state** that's stored: a new version, the same steps as a
    task file's (its schema with the shared parts reused, `VERSIONS`,
    `Content`, `LATEST_VERSION`, a `migrateVn` and a `case` in `migrate`,
    tests), plus `restoreScreen`.
  - **Data that can't be read** (the user's words: "if the file is damaged
    then you open with default and leave the file alone, saves fail, we
    see errors. If the file is in newer version you do exactly the same.
    Each save first checks what it overwrites."; it replaced keeping such
    data under an `unreadable` key, and listing a damaged profile on its
    own). Damaged data (bad JSON, a wrong shape, a missing or non-numeric
    version, one bad profile) and a valid higher version get the same
    treatment: the project opens with Default alone, with one board pane;
    what's stored stays byte for byte as it was; every save fails; and a
    line under the top bar (`SaveProblem` in `Dashboard.tsx`, like the
    connection's error) says "Changes aren't being saved:" and why, which
    is also logged. **Each save checks what it would overwrite first:**
    `storedProblem(text)` (`parseSetup.ts`, a real parse, not a look at
    `version`) allows nothing stored and anything that reads fine at a
    version this build knows, older ones included, since they migrate.
    So data damaged or upgraded while the app is open is caught at the
    next save, and the error appears then. The check is in the hosts, in
    one step with the write (`writeDashboard` rejects with the reason, and
    the page shows it): the page can't read and then write, because a save
    during `pagehide` or quit can't finish a second async step. Electron's
    main process does both inside its queue (`dashboardStore.ts`), the
    browser synchronously (`preload/browserDashboards.ts`, tested with a
    fake storage). A failed save loses nothing: the user goes on in memory
    (`problem` in `SetupStore`), the next change or `flush` tries again,
    and once the data has been fixed or removed by hand the save goes
    through and the line goes away. Any failed save (a full disk too) shows
    the same way. Meanwhile picking, adding and removing profiles are
    disabled, saying why (`PROFILES_LOCKED`), since they couldn't be
    saved. Opening still writes nothing, so a project opened and left
    alone never touches a file fixed in the meantime. Removing the project
    from the welcome page deletes its data whatever state it's in, as the
    user's own action. Two windows on one project: the last save wins,
    for the whole document, so a window that was open before a profile was
    added drops it when it saves; on different projects they write
    different files, so they can't touch each other.
  - **Where it's kept:** one document per project, through `window.native`
    (below). The browser: localStorage, `gittasker_dashboard_<project id>`.
    Desktop: `<userData>/dashboards/<project id>.json`, in
    `app/src/dashboardStore.ts` (tested; the server's `data.json` isn't
    touched). The main process knows nothing of a setup's form but what
    `storedProblem` tells it: it hands back a file's text as it is and
    keeps JSON objects. It takes project ids only (`isProjectId`: 12 hex characters, and a file's path is built
    from nothing else), and a setup must be a JSON object under 1,000,000
    characters. Atomic writes (temp file + rename, `writeJsonAtomically`,
    shared with the data store), one at a time and in order, reads
    included. Removing deletes that project's file only. Quitting waits
    for writes in progress (`will-quit`);
    the page saves on `pagehide`, as the window closes. Checked with
    closing and quitting right after a change; a `window.close()` from
    the page's own script loses that write, but nothing calls it.
  **Graph view** (task h4ByUELIYc0AyrpNtAy2g;
  `web/src/components/GraphView.tsx`; the user's words: "this is supposed
  to feel like a tech tree in a game, that you unblock as you progress",
  so its shape stays stable and simple): pick a root task, and the pane
  shows it on a canvas with what it waits for (its blockers, theirs and
  so on) below it and what waits for it above it, row by row, as far as
  the pane's Blockers control says (below, Placement). **Only `blockedBy`
  links count** (task lYS6xzps4wUj6NFJrL9vC, the user's words: "Related
  tasks can disappear from the tree for now, I'm mostly concerned with
  blockages"): no related task or line appears in any setting, while
  task files keep `related` and the task dialog lists them.
  **Controls row:** Back and Forward (below, History), then the root
  combobox (`RootCombobox`, the ARIA combobox
  pattern on a `Popover`: a text box with a magnifying glass listing the
  tasks whose title contains the typed text, ignoring case, in the
  board's order, each with a check on the current root, its type icon,
  title, status dot and short id; broken files and cancelled tasks
  aren't listed; typing
  makes the first match active, Down and Up open the list and move
  through it (wrapping), Enter picks, Escape closes the list or, closed,
  clears the box, Tab or a press outside closes it; the focus stays in
  the box (`aria-activedescendant`); not editing, the box shows the
  root's live title; its X, Escape, or leaving it empty clears the root,
  emptying the graph; the matching and moving are `web/src/rootSearch.ts`,
  tested), then, at the right end, the Blockers control (below), the zoom
  controls (below, Zoom) and the eye button, choosing what the nodes
  show, as on the board (`web/src/components/GraphToolbar.tsx`). One
  line at every width: Back and Forward are in every step; the combobox
  takes the free space (at most 24rem)
  and shrinks first, down to `ROOT_MIN_WIDTH` (128px); past that the
  Blockers button keeps only its icon (and its count), then the zoom
  controls fold into their level's menu; the eye never moves; past the
  last step the combobox shrinks on (about 70px in a 288px pane, its
  list keeping its own width). Which step fits is pure and
  tested (`web/src/graphToolbarFit.ts`, `fitGraphToolbar`, like the
  board's `fitToolbar`), from widths measured in a hidden copy of the
  controls; the measuring is shared with the board toolbar
  (`web/src/components/Measures.tsx`: `Measures`, `Measure`,
  `useControlWidths`). A new control in the row adds its widths there,
  and a step if it has a compact form. **Blockers control**
  (task lYS6xzps4wUj6NFJrL9vC, `web/src/components/BlockersControl.tsx`;
  the choices and their logic in `web/src/graphBlockers.ts`, tested; the
  user's words: "I think I'd like to decide how much blocked tasks I want
  to see down and up the tree"): a button (the `Link` icon and
  "Blockers") opening a `Popover` (dialog "Blockers", focus on the first
  checked depth when it opens) with two depths under "Steps from the root
  task", each a `SegmentedControl` (Off, 1, 2, 3 or All): "What it waits
  for" (`down`) and "What waits for it" (`up`), then Reset (back to the
  start; disabled at the start). Every change redraws the graph at once,
  the root staying where it is (the pan is relative to it). The start
  (`DEFAULT_BLOCKER_DEPTHS`): Down All and Up Off, so every blocker of
  the root and nothing above it; both Off shows the root alone. The
  button says how many of the two differ from the start ("Blockers · 2",
  named "Blockers, 2 changed", `changedBlockerDepths`), so a narrowed
  graph isn't mistaken for the whole picture, and its tooltip spells them
  out (`describeBlockerDepths`). `graphRules(depths)` turns the panel's
  choices into the traversal's `GraphRules`.
  **Empty by default:** "No task picked" until a root is picked; a root
  that's gone or unreadable shows an empty pane saying so (its id is
  kept, so it comes back with its file), and a cancelled root another
  one, "The task was cancelled" (`noGraphReason`; below, Cancelled
  tasks). **Cycle warning** (task
  MmOobcojLFgdm86ZJwGwv, the user's request: "the graph view should warn
  about cycles in blockedBy"; `web/src/components/CycleWarning.tsx`,
  the logic in `web/src/blockedByCycles.ts`, pure and tested): a
  `blockedBy` cycle is a mistake by a task's author, since none of its
  tasks can ever be finished. A pane with a cycle's task on its graph
  shows a band above the canvas, in `system-red` like the app's other
  alarms, saying so and listing every task of the cycle, shown or not:
  its full id (`CopyId`) and its title. `findBlockedByCycles` works
  from all the project's parsed tasks, never the drawn links, so the
  Blockers depths can't hide a cycle; `selectBlockedByCycles` runs it
  once per change to the tasks, for every pane, so it's live and never
  runs on a render or hover. A task listing itself is a cycle of one;
  tasks that can all reach each other are one cycle, however many loops
  tangle them, and separate cycles are listed apart ("Cycle 1", "Cycle
  2"). A cancelled task doesn't count (`isInGraph`, the Graph's own
  rule), so a loop through one isn't a cycle. A cycle whose tasks are all finished gets no warning; one with
  any open task does, its finished tasks listed too. An id with no task,
  or whose file can't be read, is never in a cycle. **Which cycles a
  pane warns about is one function, `cyclesToWarnAbout`** (the likeliest
  default to change): today those sharing a task with the graph, so none
  with no root, or a root that's gone, unreadable or cancelled; the band is drawn
  whatever the pane shows, so changing that function is enough. The band
  takes its room from the canvas, never covering it: at most 3/5 of the
  pane's content and 12rem, the tasks scrolling inside that, so a pane
  at its minimum size keeps its one-line message and two rows of tasks
  (keep the message that short). The chevron folds the list away, which
  is the component's own state, never in the pane's. The canvas just
  sees a smaller pane. **Traversal**
  (`web/src/taskGraph.ts`, `traverseGraph(root, lookup, rules)`, pure and
  tested): breadth first from the root (row 0), by steps from it,
  following paths that each go one way: `down` from a task to the ids in
  its `blockedBy`, in their order, and `up` to the tasks that list it,
  by id (never in the project's task order, which is newest `updatedAt`
  first, or finishing a task would move its card), each as many steps as
  the Blockers control says, so with C blocked by B and B by A, root C
  shows B, then A, below it (with "What waits for
  it", root A shows B, then C, above it). An edge always runs from the
  task that lists the blocker to the blocker (`GraphEdge`), whichever way
  it was followed (below, Arrowheads). **Placement** (task
  Qp1uxuDd7eIfVjAQmbcHJ, the user's words: "if a node lists other
  nodes, the other ones go below; if a node is listed by other nodes,
  the others go above"): a step `down` goes a row lower, a step `up` a
  row higher (`GraphStep`); a node's `layer` is its row relative to the
  root's, negative above. So with only Down the root is at the top, with
  only Up at the bottom, and with both in the middle. **A path from the
  root only goes one way**, so the two sides never mix, nothing but the
  root is in its row, and a task that neither blocks the root nor waits
  for it is never shown (no sibling: down to a blocker, then up to that
  blocker's other dependents). A link no path follows isn't drawn, even
  between shown tasks: past a depth, or between the two sides. Each task
  appears once, placed by its shortest path (fewest steps); one as near
  both ways (only in a cycle) goes below the root ("ties go below", the
  orchestrator's default). The root never moves.
  A link to a task
  already shown (a shared dependency, a cycle, a task listing itself) is
  still an edge, to where it is, so shortest paths alone can put a
  listed task level with, or above, its lister. **Blockers' rows** (task
  Q7fpNKsloPPLAf91IQPz5, the user's words: "block arrows always go
  upwards"; `web/src/graphRows.ts`, `settleRows`, pure and tested):
  `traverseGraph` is `reachGraph` (the shortest paths above, which decide
  what's shown) and then `settleRows`, which only changes rows: outside
  a cycle, a blocker is in a row below every shown task it blocks, for
  every Blockers setting, placeholders too, and never in the same row. So
  with Root blocked by Support and Other, Other by Build and Build by
  Support, the rows are Root, Other, Build, Support, and Root's link to
  Support runs down past the rows between them. Only edges that are
  drawn count. Tasks move away from the root only as far as the rule
  needs, those below it further down and those above it further up, and
  rows that already keep it stay. Nothing but the root lands in its row.
  A task crosses the root's row only for a blocker on the other side:
  the root's blockers (directly or not) are below it and what it blocks
  above it, whichever way a path reached them; a task only up paths
  reached stays above unless the root waits for it, and takes the tasks
  it blocks up with it; otherwise a blocker goes to the side of the task
  it blocks. So blocking links never mix the sides. In a cycle,
  each link that would close it is left out of the rule, wrong-way links
  first, so the cycle keeps its rows and every other link follows the
  rule; a task listing itself is left alone. With the rule, every
  arrow outside a cycle points up, from the blocker below (it's at the
  blocked task's bottom, below, Arrowheads). A random graph check covers
  every Blockers setting and root (`graphRows.vi.test.ts`). An id with no
  task, or whose file can't be
  read, is a small dashed placeholder node saying so (with the id), not
  followed, once per id. **Cancelled tasks** (task
  WpBQQdxSvl0W73sGjypOG, the user's words: "Cancelled tasks should not
  be displayed in the graph at all"; `isInGraph` in
  `web/src/taskGraph.ts`): links are read as if a cancelled task weren't
  there, either way and in every Blockers setting: no card, no line
  to or from it, no placeholder, and nothing followed through it, so a
  task reached only through one isn't shown (nor does a cycle through
  one count). `GraphLookup.tasks` still holds cancelled tasks, or an id
  listing one would look like an id with no task; the traversal's one
  place that follows a link leaves them out. The Graph's task dialog
  isn't changed: it still lists a cancelled blocker or related task. A
  cancelled root has no graph and shows its empty state, its id kept,
  so it comes back when the task is reopened; the combobox doesn't list
  it (`matchTasks`), but while it's the root the box shows its title,
  so it can be cleared, and Back and Forward name it by its title. A
  check that a graph with cancelled tasks equals the same graph with
  them removed covers every Blockers setting and root
  (`graphRows.vi.test.ts`). The rules are a parameter, `GraphRules`
  (`down` and `up`, each a number of steps, `Infinity` all the way, 0
  off; a path is followed from tasks fewer steps from the root than that
  way's number), set per pane by the Blockers control;
  `DEFAULT_GRAPH_RULES` (all the way down, nothing up) is the start. A
  brute force over every walk checks the traversal for every combination
  of depths (`graphBlockers.vi.test.ts`). **Layout**
  (`web/src/graphLayout.ts`, `layoutGraph(nodes, edges)`, pure,
  synchronous and tested; our own, not `elkjs`: ELK picks its own layers,
  but ours are fixed by the traversal, and it's async and large): each
  layer a row, from the lowest (the highest row above the root) down,
  top-aligned, as tall as its tallest node; rows ordered by
  the barycenter heuristic (sweeps down and up, keeping the order with
  the fewest crossings), nodes evenly spaced, every row centred on one
  axis (so the root is centred). Edges are orthogonal: each leaves its
  source's bottom from a port of its own (a side's ports spread around
  its middle in the order of where they go) into the channel under the
  row, then into the next row's node top (down), back up into a node of
  the same row's bottom, or, for any other edge (up to an earlier row, or
  down past one), along a lane outside every row on the nearer side to
  the channel by its target. In a channel each sideways segment gets its
  own track, stacked in the order that crosses fewest, so no two run
  along each other and no edge passes through a node; channels grow with
  their tracks. Two tasks blocking each other keep two arrows.
  `web/src/edgePath.ts` (`edgeShape`, tested) draws a route
  with rounded corners (8px, smaller where a segment is short) and an
  arrowhead at its first point, its tip on the card's edge.
  **Arrowheads** (task JFPPxuf4jwyVcbk8hF0Mt, the user's words: "the
  blocked links should have an arrow that points from the blocking node
  to the blocked"): an edge's is at the blocked task (the listing task,
  the route's start), so it points from the blocker to the task it
  blocks; every route leaves its source's bottom, so the arrowhead is
  always on the blocked task's bottom pointing up (with Blockers' rows,
  the blocker is below, except for a link a cycle leaves out of that
  rule, which runs around the rows to the blocker above or beside it).
  The same every way, for cycles and a task listing itself (tested
  through the traversal and the layout in `graphBlockers.vi.test.ts`).
  **Green links** (task QbokAPJ4k5B4t60IEs2tZ; the user tried dashed,
  black or white, and only gray lines first): like a tech tree's links,
  an arrow shows whether it's cleared. Every line is solid. An arrow
  comes out of the blocker, the edge's `to`, so that's the status that
  counts (`isEdgeCleared` in `web/src/taskGraph.ts`, tested): line and
  head are green (`system-green`) when it's `finished` and gray
  (`system-gray`) otherwise, also from a placeholder, which can't be seen
  to be finished (a cancelled blocker has no arrow). Where lines overlap,
  green is on top (`clearedOnTop`, tested).
  **Canvas** (`web/src/components/GraphCanvas.tsx`): a scroller that pans
  by scrolling (trackpad or wheel) or by dragging the background (a
  grab cursor; nodes keep their clicks), **freely** (review round 1 of
  task WCado3gcz3YJL1IsvCyKs, the user's request: "pan the canvas even
  if it's very zoomed out"): free room around the drawing on every side
  (`scrollRoom`, padding of the pane's size less what must stay in view,
  from the pane's measured size, `useViewSize`) lets it go anywhere in
  the pane, at any zoom and whatever its size, so a small graph at 10%
  can sit in a corner. It can't be lost: panning stops when only a
  quarter of the pane's width or height (`KEEP_IN_VIEW`), or the whole
  drawing if it's smaller, is left in view at an edge (the browser's own
  scroll range, so scrolling and dragging stay native and smooth). Nodes are `TaskCard`s,
  16rem wide (a board column), absolutely placed; they're drawn first,
  hidden, to be measured (a `ResizeObserver` with `flushSync`, like the
  board toolbar; the observer's border box sizes, which the zoom doesn't
  scale), and laid out again when one changes size (a title, the
  eye's choice), before paint. A click on a node opens the task dialog
  (every task, no filters; the focus goes back to the node), at any
  zoom. **Shift+click** on a task node (task 6FtRjJ4PpIVDvt1n2VpP7, the
  user's request), anywhere on it, its id button included (caught
  before the button, so nothing is copied), or Shift+Enter on its
  focused title, makes it the pane's root through the combobox's own
  path (`GraphView`'s `setRoot`: same depths and zoom, the new root's
  start view, the combobox shows its title), without opening the
  dialog, selecting text or moving the focus. Shift with Ctrl, Alt or
  Cmd isn't the gesture; the root's own card and placeholders do
  nothing (`web/src/rootGesture.ts`, tested). When the focus was in the
  graph (Shift+Enter), the new root's card gets it (without scrolling),
  since the keyed canvas is replaced. `TaskCard` does it only with an
  `onMakeRoot` prop, which the board doesn't pass.
  **Hovering an edge or a card** (task m4IdKFdaKJknwKpeeIEWU, the
  user's decisions: first "hide other lines", then "dim other lines and
  other cards, like opacity 60%", then, in review, "increase the dim to
  like 40%" and "should also work when hovering over a card: dim all
  cards and connections not directly connected to that card"): what's
  hovered lights some cards and lines, and every other card
  (placeholders too) and line goes to 40% opacity, with a 100ms fade;
  the lit lines are drawn again on top of the others, at full opacity;
  leaving brings everything back. Over a line: the line and the cards at
  its two ends. Over a card: the card, every line to or from it (either
  kind, either direction) and the cards at their other ends; just the
  card with no lines. Cards are drawn over the lines, so on both, the
  card's rule applies. A line reacts within `EDGE_HIT_WIDTH` (8) screen
  pixels at any zoom: an invisible wider stroke over each line (the only
  part of the edges' SVG that takes the pointer), in drawing order, so
  where two overlap the one drawn on top wins. Cards keep their hover
  tints, clicks, Shift+click and buttons. The cursor over a line stays the
  background's, a click on a line does nothing, a drag from a line pans,
  and nothing is lit while dragging. Keyboard focus lights nothing. The
  pure part (an edge's key, what a hovered edge or card lights) is
  `web/src/graphHover.ts` (`graphHighlight`), tested. **Keep it cheap:**
  the hover is the `Edges` component's own state, so hovering re-renders
  only the edges (their lines memoized), never the cards, the layout or
  other panes. A card's hover is read with `pointerover`/`pointerout`
  listeners on the node list (not on the cards, so their rendering and
  click handling stay untouched), and cards are dimmed by setting
  `data-dimmed` on the list's items, both by the items' order (the
  nodes' order, like their measuring), styled by the list's classes.
  **Unblocked tasks** (task PK60JGuYFi1TvovgozhHV, the user's words: "this
  is supposed to feel like a tech tree in a game, that you unblock as you
  progress"; a border at first, then, in task QbokAPJ4k5B4t60IEs2tZ,
  "change borders for shadows"): the blue glow is
  a tech tree node's "available to unlock" state, showing what to do next
  and what can be done in parallel. A task is unblocked when its status
  is `backlog` or `to_do` and every task in its `blockedBy` is `finished`
  (none counts); `in_progress`, `finished` and `cancelled` tasks never
  are. A cancelled blocker doesn't block (the Graph's own rule,
  `isInGraph`), an id with no task or an unreadable file does, since it
  can't be seen to be finished, and a task in a `blockedBy` cycle is
  never unblocked, even with its blockers finished. The rule is
  `findUnblockedTasks` (`web/src/unblockedTasks.ts`, pure and tested),
  read through `selectUnblockedTasks` from all the project's tasks, so
  it's live, once per change to the tasks, and neither the Blockers depths
  nor what a pane draws can change it. Only the Graph passes a `mark` to
  `TaskCard` (`graphCardMark`, tested): the board's cards don't change,
  and placeholders are never marked. Locked cards aren't dimmed or
  restyled. The glow is a `box-shadow` in `system-blue` outside the card,
  so it takes no room: a card keeps its size and place, and the layout
  and pan don't change. It's on the card's own `after:` layer with a
  negative `z-index`, under the lines and under every card, since a shadow
  on the card itself would be drawn over the arrowheads on its edge. The
  drawing's `isolate` keeps that layer above the pane's background, and a
  dimmed card's opacity takes its glow with it. Its size is `CARD_GLOW`,
  blur 14px and spread 2px at 100%, scaling with the card down to
  `CARD_GLOW_MIN`, blur 2 and spread 1 on screen (`cardGlow`, tested; set
  by the canvas as `--card-glow-blur` and `--card-glow-spread`), so it
  reads across a whole graph at low zoom, always short of the next card.
  The focus ring, a sharp line, stands out inside the soft glow. Screen
  readers get "(unblocked)" in the card's name.
  **Finished tasks** (task QbokAPJ4k5B4t60IEs2tZ, the user's words: "the
  finished tasks get green border, but stay in their original color",
  then "change borders for shadows", reversing "finished tasks are
  displayed just as all the others"): a finished task's card has the same
  glow as an unblocked one, in `system-green`, in both themes, its
  background unchanged. It's the same `mark` on `TaskCard`, so the same
  size and zoom rule and the same rules for the board and placeholders. A
  finished task is never unblocked, so a card has at most one of the two.
  Screen readers get "(finished)" in the card's name. It's live, and a
  status change moves no card: it changes `updatedAt`, and with it the
  project's task order, so the traversal never uses that order.
  **Zoom** (task WCado3gcz3YJL1IsvCyKs; the pure logic in
  `web/src/graphZoom.ts`, tested): the drawing is laid out at 100% and
  scaled as a whole with a CSS `scale()` from its top left corner, inside
  a box of the scaled size (so the scroll range fits it, and the layout
  is the same at every zoom); nodes, edges, arrowheads and spacing scale
  together, the text is drawn sharp (no `will-change`), the 24px margin
  of a new root at the top and of Fit (`GRAPH_MARGIN`) stays 24 screen pixels, and
  an edge's line is never thinner than one
  screen pixel. Range 10% to 200% (`MIN_ZOOM`, `MAX_ZOOM`). **Gestures:**
  a trackpad pinch arrives as `wheel` events with `ctrlKey`, and Ctrl or
  Cmd + a mouse wheel likewise; the canvas's non-passive `wheel` listener
  takes those (`preventDefault`, so the page doesn't zoom), applies at
  most one zoom per animation frame (`flushSync`), each event a factor
  (`wheelZoomFactor`: small pinch steps, a wheel notch capped at about a
  quarter), around the pointer (`zoomAround`: the graph's point under it
  stays put). Plain wheel events still scroll, and dragging still pans.
  The page's own zoom shortcuts (Cmd/Ctrl + plus, minus) aren't touched.
  **Controls** (`web/src/components/ZoomControl.tsx`, in the controls row
  before the eye): zoom out, the level (e.g. "54%", as wide as "200%"; a
  `DropdownMenu` with Fit and 100%, 100% checked at 100%) and zoom in,
  the buttons stepping through `ZOOM_STEPS` (`zoomStep`, like a
  browser's: 10, 25, 33, 50, 67, 75, 90, 100, 110, 125, 150, 175, 200%)
  around the view's middle, disabled at the ends of the range; folded
  (the narrowest step), the level's menu also has Zoom in and Zoom out.
  Fit (`fitView`) scales the whole graph to the pane with its margin,
  never above 100% nor below 10%, centred, top at the margin; disabled
  with no graph. Without a graph the other actions just set the zoom.
  The canvas does the zooming (`GraphCanvasControls`, `zoomTo` and
  `fit`, an imperative handle `GraphView` holds), so the pan changes in
  step. With the free room, the point under the pointer stays put on
  both axes at every zoom (except where the view is held at the room's
  edge); a zoom starts from the pan as kept, unless the scroll position
  shows another one (held at an edge), so the scroll position's rounding
  doesn't add up over a pinch. **Live:**
  the graph is recomputed from the store's tasks, so titles, statuses
  and links follow the files. **Per pane** (`GraphPaneState`,
  `web/src/graphPane.ts`): the root, the eye's choice (start: the board's
  default), the depths (`blockers`, start above), the pan, the
  zoom (`zoom`, start 1, i.e. 100%) and the history of roots (below),
  copied by a split, saved with the setup. **History** (task
  6FtRjJ4PpIVDvt1n2VpP7, review round 1, the user's request: "undo and
  redo buttons like in a browser"; `web/src/graphHistory.ts`, pure and
  tested): each pane keeps its earlier roots like a browser tab, saved
  with the setup, starting empty. Every root change adds an entry: a
  combobox pick, a Shift+click / Shift+Enter, and clearing the root (an
  entry with no root, so Back brings it back). Picking the current
  root again adds nothing, a new root after going back drops the
  forward entries, and at most `GRAPH_HISTORY_LIMIT` (50) entries are
  kept, the current one included, the oldest dropped. Each entry keeps
  the pan its root was left with (read live from the canvas, so a
  scroll not saved yet counts). Back and Forward, at the left end of
  the controls row (icon-only `Chevron`s with the zoom buttons' look),
  go one entry that way without adding one. The view comes back where
  it was when that root was left. The zoom and Blockers depths stay.
  A gone, unreadable or cancelled root shows the usual empty state.
  Each button is
  named after where it goes ("Back to <title>", "Back to no root", the
  id for a task that's gone), and is disabled with nothing that way. A
  button disabled by its own click hands the focus to the other one, or
  to the combobox.
  The pan is kept
  relative to the root's card, in the graph's units (pixels at 100%, so
  it means the same at every zoom; `x`: the view's middle right of the
  root's middle; `y`: the view's top below the root's top). **Where the
  view starts** (task Qp1uxuDd7eIfVjAQmbcHJ; the orchestrator's default)
  for a newly picked root, which keeps the zoom (`startView`): with
  nothing above the root, the root centred sideways, 24 screen pixels
  from the top (`startPan`); with rows above it, the root centred in the
  pane, so both sides are in view. It depends on the graph and the
  pane's height, so a new root's pan is `undefined` in the pane's state
  until the canvas lays the graph out and works it out (and saves it);
  a split before then starts its own. Only a new root starts again:
  changing the settings keeps the view, so the
  view stays put as the graph, a setting or the zoom changes and as the
  pane is resized; it's
  read back from the user's scrolling and saved 200ms after the last
  scroll or zoom (a scroll the browser makes to keep the position in
  range after a resize isn't saved). The zoom lives in `GraphView`'s
  React state while it changes (a pinch would otherwise re-render the
  whole pane screen many times a second) and is saved in the pane's
  state 200ms after its last change. The board's filters don't apply.
  The Board view is **one kanban board for the
  whole project**, never split by worktree, inset from the pane's edges
  by as much as the gap between its columns (16px on every side, in
  both layouts; the user's review decision, "same as gap"): columns (with counts; the
  board scrolls sideways when narrow, and in the horizontal layout it's
  as tall as its tallest column, at least the rest of the pane, the pane
  scrolling it down as a whole, all columns together; never shrunk to
  the pane, since its columns clip their cards, task
  7fvJcVpdPrA93xDDfuEjZ), **only those with tasks** (task
  8oMcRiXyA0FWX9FnFEoi1, the user's decision: "the columns on the board
  that don't have any tasks should not be displayed"), whatever the
  field, counting the tasks the pane's filters leave, so a column comes
  and goes live with its tasks; a project with no tasks at all says "No
  tasks yet", whatever the filters. Each column opens and closes **with its chevron
  only** (closed: a sideways strip with its name and count, compact
  (the user's review): 34px wide, the 22px chevron (`CONTROL_SQUARE`)
  with 6px (`p-1.5`) around it, 12px text), starting
  open; nothing opens or closes one on its own, and there's no lock or
  "automatic" state (removed by the same task). Which columns are closed
  is the board pane's (`closedColumns` in `BoardPaneState`,
  `web/src/closedColumns.ts`, tested): per field and group
  (`columnKey`), so a column that goes and comes back, or a layout
  switch, keeps it; a split copies it, and it's saved with the setup. Each
  column is
  optionally split into sections, wide rounded cards with the title and,
  below it, a subtitle of the items chosen with the toolbar's eye button
  (below, Card subtitle), and
  broken task files as error cards in a strip above the board (never
  grouped; their subtitle is always the full id and the worktree, or the
  remote branch, whatever the eye button chose). **Card subtitle** (`web/src/cardSubtitle.tsx`):
  each item a card's subtitle can show is defined **once**, in
  `SUBTITLE_ITEMS` (with `defineSubtitleItem`): its `name` (in the eye
  button's menu), `valueOf(task)` (`undefined` when the task has none:
  the card leaves the item out), `render(value)` (how the card draws it;
  shortened values and icons give the whole on hover and to screen
  readers) and `place` (`start`: one after another, never cut short,
  wrapping onto more lines on a narrow card; `end`: on the right, the
  part cut short, kept at least 3rem wide). The menu and the cards both
  work from that list, so **adding an item is one entry in
  `SUBTITLE_ITEMS`** (shown in task W0sOFkLWlZpslcEl8bIyU's report with a
  temporary item). The items, in the card's order: Type (the type's icon,
  its name on hover), Id (first 8 characters, monospace, the full id on
  hover; a click copies the full id, below, Copying ids), Status (a pill: the dot, centred on the name), Created and
  Updated (`createdAt` and `updatedAt`: the date and the time of day as
  `formatTime` writes them, hours and minutes in the viewer's locale and
  time zone, "Created …" / "Updated …" on hover; both drawn by one
  `TaskTime` component in `cardSubtitle.tsx`; migrated pre-v6 tasks all
  show the `GITTASKER_FIRST_COMMIT_AT` time, Nov 20, 2025), PR (`#16`,
  plain text: a click opens the dialog, which has the link), Tags and Areas (a chip per tag or
  area, in the task's order, wrapping on a narrow card, the whole list on
  hover; both drawn by one `Chips` component) and Worktree (the folder
  name, the full path on hover; `end`; for a copy that's only on the
  remote, its branch as git shows it, `origin/tasks/abc`, which no folder
  name looks like, with "On the remote branch …, not on this machine" on
  hover; one `SourceName` component, also used by the broken files' cards).
  The item keeps its name and its id, `worktree`, which saved setups
  hold. The status pill and the tag and
  area chips share one style, the `Chip` component in
  `cardSubtitle.tsx` (16px tall like the subtitle's line of text, so chips
  never make a card taller; `bg-fill-tertiary`, 11px text); give any new
  chip-like item that component, not a style of its own. Status and Type use their `BOARD_FIELDS` entries'
  `label` and `mark`, never their own. `cardSubtitle(task, chosen)` (pure,
  tested) gives the chosen items the task has a value for, in
  `SUBTITLE_ITEMS` order, split by place; with none, the card shows just
  its title, no empty line. Start (`DEFAULT_SUBTITLE`): Type, Id and
  Worktree, the subtitle from before it could be chosen (Tags off). The choice is
  the board pane's (`BoardPaneState`, in `web/src/boardLayout.ts`, part
  of the pane screen's state), passed down through `CardSubtitleContext`
  (`useCardSubtitle()`), like the layout; a Graph pane has its own (its
  `GraphPaneState`). The card itself is one component, `TaskCard`
  (`web/src/components/TaskCard.tsx`, with its subtitle), used by the
  board and as the Graph's nodes, and the eye button is one,
  `SubtitlePicker` (`web/src/components/SubtitlePicker.tsx`); never copy
  either. **Draft cards** (task xwQdx5wrWvpcSdpbPoEmr, the user's words:
  "a task card that is draft should be displayed with a background being
  stripes like on a yellow/black buildign tape liek construction", then
  "the stripe should be between current card background color and and bit
  lighter tone in dark mode and bit darek tone in dark mode", and, after
  seeing it, "the stripes should be darker in dark mode and darker in
  light mode" and "the change in tone should be smaller, stripe color
  should be closer to original background"): a draft's `TaskCard` (`task.draft`;
  above, Drafts and the final branch) has diagonal stripes as its
  background, wherever it's shown: on a board whose Draft filter lets
  drafts through and on the Graph's nodes, which show every task. The
  stripes alternate between the card's own background and a slightly
  darker tone of it in both themes, the `draft-stripe` token (`#f3f3f6`
  on the light theme's white card, `#141416` on the dark theme's
  `#1c1c1e`; the worker's choice by eye: subtle on purpose, a smaller
  step than the `fill-tertiary` stripes it replaced, the pattern still
  made out when looking at the card): 8px bands at 45° (`.draft-card` in `index.css`). Only a background image: the card keeps its size and place,
  its hover and pressed tints show over the stripes, and the glow, the
  dimming and the focus ring are unchanged; in the Graph the stripes
  scale with the card. Screen readers get "(draft)" in the card's name,
  before "(unblocked)" or "(finished)". Broken-file cards and the Graph's
  placeholders are never striped. The task dialog has a "Draft" row
  ("Not on the final branch yet") for a draft, none otherwise.
  **Grouping fields:** what
  the columns and the sections group by is chosen in the board toolbar
  (both list the fields in `BOARD_FIELDS` order: Columns: Status | Day |
  Type | Tag; Sections: Status | Day | Type | Tag | None; start: status
  columns with day sections). Each field is defined **once**, in
  `BOARD_FIELDS` (`web/src/boardFields.ts`): its name, `groupsOf(task)`
  (the groups a task falls in; a list, so a field with several values per
  task fits; never empty, or the task isn't on the board, so a task with
  no value gets a group of its own, e.g. "No area"), the groups' order (fixed `groups`
  or, for open-ended groups, `compare`; either way only groups with
  tasks are shown), `label(group)` and an optional
  `mark(group)`, a `GroupMark` (`web/src/boardGrouping.ts`): what sets a
  group apart before its label, as data, either `{ kind: 'dot', color }`
  (a background class) or `{ kind: 'icon', icon, color }` (an icon
  component and a text class). Every view draws a mark with the `Mark`
  component (`web/src/components/Mark.tsx`: a dot, smaller in section
  labels, or a 16px icon), so other code (e.g. filters) can show a
  field's marks the same way. The order is top to bottom
  (sections, and columns in the vertical layout); `reverseHorizontally:
  true` reverses it for columns side by side, for a field read like a
  timeline, and the board then starts scrolled to the right end (when it
  opens, switches to those columns or to the horizontal layout), so the
  first groups are in view. `web/src/boardGrouping.ts` knows no
  field: `groupBoard(tasks, columns, sections, layout)` (columns and
  sections never include empty groups; tasks keep their order everywhere), and `chooseColumns` /
  `chooseSections`, the selector rules (the columns' field is disabled in
  Sections; choosing the sections' field in Columns swaps the two, the
  user's decision). The board and the toolbar read everything from the
  field definitions, so **adding a field is one entry in `BOARD_FIELDS`**,
  nothing else (its tests: `boardGrouping.vi.test.ts` uses made-up fields
  and checks every pair of fields). The choice is the board pane's,
  passed down through `BoardGroupingContext` (`useBoardGrouping()`, in
  `web/src/boardLayout.ts`), like the layout. **Status**
  (fixed groups in `TASK_STATUSES` order, each with its status color):
  one column per status with tasks, in that order; as sections, one per
  status with tasks there, its label with the status dot. **Day** (the calendar day of
  `updatedAt` in the viewer's time zone, `localDay`; later days are
  higher and further right, the user's review decision): as columns, one
  per day with tasks, oldest on the left and newest on the right in the
  horizontal layout (`reverseHorizontally`), newest at the top in the
  vertical one, the header the date; as sections, newest
  at the top, a small, quiet date label per day. Day labels are in
  the viewer's locale with the year (`formatDay`, `dateStyle: 'medium'`,
  e.g. "Oct 25, 2026"; never "Today", so it can't go stale overnight).
  Section labels show even when a column has only one section; in the
  vertical layout they span the full width. Counts are cards, not
  sections; a closed column shows no sections. Version 1 and 2 files
  all fall on the migration constant's day. The web's Vitest config pins
  `TZ` (`Europe/Warsaw`), so day tests don't depend on the machine.
  **Type** (fixed groups in `TASK_TYPES` order: Feature, Fix, Chore, the
  user's decision; pre-v5 files are features): one column per type with
  tasks, like the statuses; as sections, one per type with tasks there.
  Each type's mark is a 16px icon in a system colour: Feature
  `BookmarkFill` (a ribbon banner with a swallowtail notch, the user's
  design), red; Fix `LadybugFill`, orange; Chore `WrenchFill`, gray. It
  was added as one `BOARD_FIELDS` entry; nothing else names a type.
  **Tag** (open-ended: only the tags in use, alphabetical, then "No tag"):
  a task with several tags is in each tag's column or section, one with
  none in "No tag" (its group is `NO_TAG`, which has a space, so it can't
  be a real tag). The label is the tag as written; no mark. Also one
  `BOARD_FIELDS` entry, so tag filters came with it.
  **Task dialog**
  (`web/src/components/TaskDialog.tsx`): a click on a task card (both layouts)
  opens the task's details in a native modal `<dialog>` (`showModal()`)
  over almost the whole window; broken-file cards open nothing. **A card
  isn't one button** (its subtitle has buttons of its own, and a button
  can't hold buttons): the title is the card's button (`data-task-card`;
  keyboard and screen readers open the task with it, and it draws the
  card's focus ring around the whole card with an `after:` overlay that
  lets clicks through), and a click anywhere else on the card (the `li`)
  opens it too, except on another button (the "redundant click" card
  pattern). The card's hover and pressed tints are left off while the
  pointer is on one of those buttons. Put any new control on a card in the
  subtitle as a `<button>` (or a link), never a click handler on a plain
  element, and stop its click from reaching the card if it's inside
  something that doesn't check. **Copying ids** (`CopyId` in
  `web/src/components/CopyId.tsx`): the card's Id item and the dialog's
  id are buttons that copy the task's full id through
  `window.native.copyToClipboard` (without opening the dialog, or
  closing it); for 1.5 seconds "✓ Copied" (or a red "Couldn't copy") is
  shown over the id, in a rounded highlight like the hover one, and a
  live region tells screen readers. The timing is `createCopyFeedback`
  (`web/src/copyFeedback.ts`, tested): a new click restarts it, only the
  latest copy's outcome is shown. The wide column has the title, the `summary` (left out when
  empty) and the body as Markdown (`web/src/components/Markdown.tsx`:
  `react-markdown` + `remark-gfm`, raw HTML not rendered, web links open
  outside the app and, in Electron, repo-relative links open the file from
  the task's worktree (`root`, the source's path; a copy on the remote
  has no files here, so its repo-relative links are plain text, as in
  the browser; see `window.native`),
  styled by the `.markdown` block in `index.css`); the narrow
  one has status, then "Blocked by" (each blocker's title, its status
  dot and name, and its id, in `blockedBy` order, so it's visible
  whether the task can start; a blocker the pane's filters show is a
  button that shows it in the same dialog, one they hide is plain text
  with the same details, since its status comes from all the board's
  tasks
  (`describeBlockers`, `web/src/blockers.ts`, tested); an id with no
  task says so, an unreadable one that its file can't be read), type
  (plain text), id (a click copies it), worktree (for a copy on the
  remote, "Remote branch" with the branch and "Not on this machine"
  instead), file path (in the repo, for a remote copy), created
  and updated times (`createdAt`, `updatedAt`; migrated tasks show the
  v6 constant as created), tags and areas (chips), related tasks (a click shows that task in the same dialog; an id not on the
  board is plain text), PR (`#16`; a link
  to `<githubUrl>/pull/<pr>` when the project's `githubUrl` isn't `null`,
  opened with `window.native.openExternal` like the body's links, otherwise
  plain text) and format version, leaving
  out empty rows. Under `md` the columns stack and the whole dialog
  scrolls. The X, a click on the backdrop and Escape close it, and the
  focus goes back to the card (in the pane it was opened from). Each
  board pane has its own dialog: it keeps only the open task's id (React
  state, never stored or put in the URL) and reads the task live from
  that pane's shown tasks by id (after its filters), so file edits show
  while it's open, and it closes if the task leaves that pane's board or
  stops matching its filters; a related task its filters hide is plain
  text, like an id not on the board, and so is a blocker (with its
  status, above). **Board toolbar**
  (`web/src/components/BoardToolbar.tsx`): the board view's controls
  row, under the pane's header (`PaneToolbar`), its controls on the
  right. Controls that change what the board shows go there, in that one
  row: the filters at
  the left end (below), and on the right the Columns and
  Sections selectors (above, Grouping fields), then the layout switcher
  and, right after it, the eye button (an icon-only `DropdownMenu` in
  `mode: 'many'`, `triggerLabel` "Card subtitle"): a menu of every
  subtitle item with check marks, each toggling the item on every card
  at once, the menu staying open while toggling (above, Card subtitle).
  Columns and Sections are dropdowns (`DropdownMenu`, below; the user's
  decision, so they stay the same size however many fields there are):
  a button with the selector's icon (`ChartBarFill` for Columns,
  `RectangleGrid1x2Fill` for Sections, in every form; the user's
  decision), its name and its choice ("Columns: Status" and a chevron)
  opening a menu of the fields, plus None in Sections,
  the current one checked; in Sections the columns' field is disabled
  (tooltip "Used by the columns"). **One line at every width** (task
  wsTwMqQIqEphTDYAWgld6, the user's request): the row never wraps; as the
  pane narrows it takes more compact steps, each pane on its own. Which
  step fits is pure and tested (`web/src/boardToolbarFit.ts`,
  `fitToolbar`: the roomiest step whose controls, measured in every
  form, fit the row's width). The steps, roomiest first: (1) as above;
  (2) Columns and Sections drop their name, keeping the icon ("▥
  Status"; the name stays in the tooltip and the accessible name,
  "Columns: Status"), and the filter chips may be cut short with an
  ellipsis, each down to `CHIP_MIN_WIDTH` (140px); (3) the chips and
  Reset go into the Filter button, which shows the count ("Filter · 2",
  named "Filter, 2 set") and opens a panel listing the filters as chips
  (a click edits one in the same panel, with a back button; the X
  removes it) with Reset, then the fields to add one; (4) the controls
  at the right end (`RIGHT_CONTROLS`: Columns, Sections, layout, eye)
  all go into a More (…) button at the row's end. They're all in the
  row or all in More, never split (the user's decision, review round 1).
  More opens a panel (a `Popover`, dialog "More board controls") with
  them, in their order, each named on its left and working as in the
  row (their menus open from the panel). With this repo's tasks, step 4
  applies below a row of about 342px with no filters (so a pane at the
  288px minimum shows Filter and More), and step 1 from about 457px. `BoardToolbar` measures every
  control in each form in a hidden, inert copy of the row (`Measures`)
  and reads the widths with a `ResizeObserver` (on the row and each
  measured control, set up again when the filters or the grouping
  change), applied with `flushSync`, so a resize never paints a step
  that doesn't fit. A control that leaves the row for More (or a chip
  for the Filter button) is a new instance there: its open menu closes
  rather than pointing at a control that moved. **A new control in the
  row must say how it compacts:** a form of its own (a step in
  `TOOLBAR_STEPS`, measured in `Measures`), or an entry in
  `RIGHT_CONTROLS` (then it goes into More with the others), never
  wrapping. The layout switcher stays a
  `SegmentedControl` (`web/src/components/SegmentedControl.tsx`, shared
  with the theme picker; text or icon segments, and a segment can be
  `disabled`, dimmed with a tooltip). **Dropdowns:** every dropdown
  panel is a `Popover` (`web/src/components/Popover.tsx`): a trigger and,
  while open, a panel under it, lined up with the trigger's start or
  `end` (for triggers at the right end of a row); Escape or a press
  outside dismisses it, and when it closes with the focus inside, the
  focus goes back to the trigger. A popover can open inside another's
  panel (a menu in the More panel): a press inside the inner one is
  inside both, and Escape closes only the latest one opened. It also
  has the shared classes for a
  panel row and a trigger button. The filters' panels are popovers with
  the dialog role; `DropdownMenu`
  (`web/src/components/DropdownMenu.tsx`) builds the ARIA menu button
  pattern on one: `items` (`value`, `label`, an optional `mark`, a
  `GroupMark` drawn by `Mark`, a `title` tooltip, and `disabled` with a
  `disabledTitle` tooltip) and a `selection`, either `mode: 'one'`
  (`menuitemradio`, a
  check mark on the current item; a pick applies it and closes) or
  `mode: 'many'` (`menuitemcheckbox`, check marks; a pick toggles the
  item and the menu stays open; `onChange` gets the values in the
  items' order). `triggerLabel` names a trigger that shows only an
  icon. A menu that also does things has `actions` (`DropdownAction`:
  `label`, `icon`, `onSelect`), `menuitem`s under its items after a
  separator, never checked, and an item can have an `action` of its own,
  an icon button at the row's end (the profile switcher's remove). A menu
  item can't hold a button, so that one is a `menuitem` of its own, a
  sibling in a `role="none"` row: the row's two buttons sit side by side,
  and the keyboard reaches it right after the item. Picking an action
  closes the menu, then runs `onSelect`; an action can be `disabled` too,
  with a `disabledTitle`.
  Keyboard: Enter, Space or an arrow on the button opens it with
  the focus on the checked item (otherwise the first, or the last with
  the up arrow); the arrows (wrapping), Home, End and a typed letter
  move through the items and actions in order, skipping disabled items
  (`web/src/menuNavigation.ts`, tested);
  Enter or Space picks; Escape closes it back to the button; Tab closes
  it and moves on. Build new dropdowns on these, not another popover.
  **Control size** (`web/src/controls.ts`, the user's decision: compact
  controls, all one height): every control in the top bar, a pane's
  header and a view's controls row is as tall as the theme picker (22px,
  12px text, little padding), icon or not. `CONTROL_SIZE` (height and
  text) is used by `popoverTriggerClass` (so every dropdown trigger, the
  Filter button and the view picker), `SegmentedControl` (one size now,
  no size prop), the filter chips and Reset; `CONTROL_SQUARE` is an
  icon-only button (the pane's split and close buttons); `CONTROL_ICON`
  (14px) is an icon inside a control, scaled to fit, never making it
  taller (the layout switcher's segments, the eye, the Filter icon, the
  pane buttons). Give new controls these, not sizes of their own. Menus
  and popover panels keep their own, roomier rows.
  **Filters** (`web/src/boardFilters.ts`, the logic,
  and `web/src/components/BoardFilters.tsx`, the controls): a Filter
  button (it opens a popover: the fields with no filter yet, then the
  picked field's values as checkboxes with their marks, and Add, disabled
  until one is checked; Escape or a press outside cancels), one chip per
  filter ("Status: ● To do  ● In progress": values with a mark are set
  apart by a gap, wider than the one between a mark and its label, those
  without one, e.g. days, by a comma; inline text, so a long list is cut
  mid-label with an ellipsis, the tooltip has it all; a click opens the
  same values to change them, with
  Apply; its `Xmark` removes it) and Reset (back to the filters a board
  starts with, `DEFAULT_FILTERS`, below; only while the filters differ
  from them, `sameFilters`, so with no filters too). The chips
  never wrap: in a narrow pane they're cut short, then go into the Filter
  button (above, One line at every width). One filter per field; values within a filter are
  OR, filters are AND; a task with several groups matches by any. A
  filter's dimensions are `FILTER_FIELDS` (`boardFields.ts`): the
  grouping fields (`BOARD_FIELDS`), then the fields offered only as
  filters, which the Columns and Sections selectors don't list; its
  values are their groups: fixed groups all listed, open-ended ones only
  those the project's tasks have (plus any already picked), in the
  field's order. Nothing in the filter code or the toolbar names a
  field, so a new `BOARD_FIELDS` entry gets filters for free (shown with
  a temporary Area field, then removed; `boardFilters.vi.test.ts` uses
  made-up fields and checks every real field). **A filter-only field is
  one entry in `FILTER_FIELDS`**, defined like a grouping field. There's
  one, **Draft** (task xwQdx5wrWvpcSdpbPoEmr; the user's words: "I need a
  filter that will show me only finalised tasks, should be on by
  default", before the naming changed to drafts): field id `draft`, the
  values Yes (`yes`: the drafts) and No (`no`: the tasks on the final
  branch), both checked showing everything (the id and the Yes/No
  wording are the orchestrator's choices). **A new board pane starts
  with "Draft: No"** (`DEFAULT_FILTERS`, in `INITIAL_BOARD_PANE`: a new
  project's first pane, a pane switched to the Board view, Default after
  unreadable data), so drafts are hidden until the chip is changed or
  removed; a split copies its pane's filters, and Reset goes back to
  "Draft: No" alone. Panes in setups saved before it keep the filters
  they had (the user's decision: no migration turns it on); there, Reset
  is offered, since no filters isn't the start. Room left, not built: a
  filter is `{ field, condition }`, and the one condition kind is
  `oneOf` (picked groups); another way to pick (e.g. a date range) would
  be another kind, with its picker in `BoardFilters`.
  The board pane applies them: `filterTasks` gives the shown tasks (the
  board, its counts and the task dialog all use only those; the
  broken-files strip isn't filtered), and `restrictField` narrows the
  columns' and sections' fields to the filter's groups, so the columns a
  filter excludes are hidden (they come back, open or closed as they
  were, when the filter goes). When no task matches, the
  board is hidden (kept mounted) behind "No tasks match the filters" and
  a Reset (left out while the filters are the start's, e.g. a project
  whose tasks are all drafts: the "Draft: No" chip is the way out). Filters are the board pane's, saved with the setup, never put
  in the URL. **Two layouts:** horizontal (the default;
  columns left to right) and vertical (`VerticalColumn`: the same columns
  stacked top to bottom, full width, one full-width card per row, the
  pane scrolls down). In vertical, a closed column is one compact
  full-width line (34px tall: the 22px chevron with 6px above and below,
  `px-4` across like the open header, so the mark, name and chevron stay
  put; 12px text) with its title horizontal, animated by the grid row
  (`1fr` → `0fr`, the `.board-column` block in `index.css`). Closed
  columns are shared by both layouts; a switch remounts the
  columns, so it jumps without animating. The layout is the board
  pane's (start: `horizontal`, `INITIAL_BOARD_PANE`), passed down through
  `BoardLayoutContext` (`web/src/boardLayout.ts`, `useBoardLayout()`),
  saved with the setup, like the whole pane screen. **Icons:** one
  component per icon in `web/src/components/icons/`, inline SVG in JSX
  (`currentColor`, `aria-hidden`, `className` passed through), named
  after the SF Symbol they resemble (`Chevron`,
  `RectangleSplit3x1`, `RectangleSplit2x1` and `RectangleSplit1x2` (the
  pane's split buttons), `Xmark`, `LadybugFill`, `WrenchFill`,
  `LineHorizontal3Decrease` (the Filter button), `Checkmark` (dropdown
  menus), `Eye` (the card subtitle button), `Magnifyingglass` (the
  Graph's root combobox), `Link` (the Graph's Blockers control), `Minus`
  and `Plus` (the Graph's zoom buttons), `ArrowClockwise` (the top bar's
  Fetch button), `Ellipsis` (the board
  toolbar's More button), `ChartBarFill` (`chart.bar.fill` hanging
  upside down, like a board's columns) and `RectangleGrid1x2Fill` (the
  Columns and Sections selectors);
  `BookmarkFill` is `bookmark.fill` lying on its side, the feature
  badge). They're hand-drawn in the SF Symbols
  style, never copied: Apple's license doesn't allow SF Symbols in a web
  app. No inline `<svg>` elsewhere, except the Graph's drawing (its
  edges). **Theme:** Apple's system
  colors as Tailwind v4 tokens in `web/src/index.css` (`@theme`, light
  values; the dark values override the same variables once, in
  `:root { @variant dark { … } }`): `grouped`,
  `grouped-secondary` (cards, list rows), `label`, `label-secondary`,
  `label-tertiary`, `separator`, `fill`, `fill-tertiary`, `draft-stripe` (the
  darker bands of a draft card's stripes), `backdrop` (the
  dimmed page behind a modal), `system-gray|blue|orange|green|red`. Use
  these names (`bg-grouped`, `text-label-secondary`), never raw colors; every page does. **Auto /
  Light / Dark:** the root route's component, `web/src/pages/Root.tsx`,
  keeps the chosen theme in a `useState` (start: `auto`) and renders
  every page under one slim top bar spanning the window (36px, a
  `separator` line under it; the user's request, so little room goes to
  it), with the theme's segmented picker at its right
  end. The page fills the rest of the window and scrolls inside it. A
  page puts its own parts in the bar with `TopBarContent` (a portal into
  one of the bar's two slots, `web/src/topBar.ts`): `side="start"`, on
  the left, and `side="end"`, right before the picker (hidden while
  empty; in a narrow window it gives way first). The project page puts "‹ Projects", the project's name, the
  connection status and the fetch note at the start and, at the end, its
  Fetch button (below, Fetch controls) and its profile switcher; the
  welcome page puts nothing in either (its own title stays on the page).
  **Fetch controls** (task KxnNpvf7XFpsPbFvpSY7g,
  `web/src/components/FetchControl.tsx`, `FetchNote` and `FetchButton`;
  the user's words: "in the ui on
  top bar i want to see a button to fetch / refresh and an information
  how long ago was the last fetch"): only for a project with an `origin`
  (`ProjectState.fetch` isn't `null`; the server's live fetch state,
  above, Fetching the remote, so every window on the project shows the
  same). A note, then the Fetch button, before the profile switcher. The
  note is the last thing in the bar's `start` slot, taking the room
  nothing else there needs (`flex-1 basis-0`, its text kept right, by the
  button) and the button the first in the `end` slot, so in a narrow
  window the note is cut short and then gone before the project's name,
  the button or the profile switcher give way (checked at 1100, 640, 560,
  500 and 400px). The
  note (`fetchNote`, `web/src/fetchNote.ts`, pure and tested) says
  "Fetching…" while a fetch runs (so also before a newly opened project's
  first fetch ends, with no time), "Fetch failed" in `system-red` after a
  failed one (git's reason on hover), and otherwise how long ago the last
  successful fetch ended (`ago`): "Fetched just now" under a minute, then
  "Fetched 1 min ago", "2 min ago"…, "1 hr ago" from 60 minutes and "1
  day ago", "2 days ago" from 24 hours, rounded down. Its hover text
  always has the exact time of the last successful fetch ("Last fetched
  Nov 12, 2026, 10:42:07 AM", the viewer's locale), also while fetching
  and after a failure. It keeps itself current with one timer set for
  the moment the text next changes (`msUntilAgoChanges`), not a ticking
  one. The button (an icon-only `CONTROL_SQUARE` with `ArrowClockwise`,
  named "Fetch") calls `fetchProject(id)` (`projectsQuery.ts`, the `POST`
  above) through a mutation; while a fetch runs, whoever started it, the
  arrow turns (not with reduced motion), the button is named "Fetching…"
  and is disabled. It's also disabled without a connection, since the
  state would be stale. A request that fails is only logged.
  The choice is never stored (user's decision): navigating
  keeps it, a reload or a new window starts at Auto. An effect sets
  `data-theme="light|dark"` on `<html>` (none for Auto). `index.css`
  redefines Tailwind's `dark` variant as "`data-theme="dark"`, or a dark
  system unless `data-theme="light"`", so the dark tokens and any `dark:`
  utility follow the choice, and Auto still follows the system live;
  `color-scheme` is `light`, `dark` or `light dark` to match. The bar's
  very end is the picker's: page content in the bar goes in those two
  slots, and nothing floats over the page. If a page needs the theme, share it through a React context
  from `Root`, not a store outside React. The page is always served by the
  server (in dev, Vite proxies `/ws` and `/api` to it), so it connects to `/ws`
  on its own host (`location.host`). Server + web are a complete app; never
  give the web its server address any other way. The web is built per host:
  `WEB_TARGET` (`browser` or `electron`, required by `vite.config.ts`) picks
  the output folder `dist/<target>` and, through `vite-plugin-ejs` in
  `index.html`, whether the browser preload is included.
- **`window.native`**: the web's one interface to features that differ
  between hosts. The type is `Native` in `web/src/native.ts` (types only, no
  Electron imports). Each host fills it in before the app runs: in Electron,
  `app/src/preload.electron.ts` exposes it with `contextBridge`; in a browser,
  `web/src/preload/browser.ts` assigns it (only the `browser` build loads it).
  The web never checks which host it runs in; it only uses `window.native`.
  It has `target` and `pickFolder()` (an absolute folder path, or `null` if
  cancelled): Electron shows the native folder picker; the browser asks
  with `window.prompt`, because `showDirectoryPicker()` never reveals an
  absolute path. It also has `openExternal(url)`: Electron opens the URL
  in the system's default browser (`shell.openExternal`; the main process
  rejects anything but `http:`, `https:` and `mailto:`), the browser a new
  tab (`window.open` with `noopener,noreferrer`). And `openPath(path)`,
  or `null` where the host can't open local files (the browser build):
  Electron opens a file of a project's worktree in the system's default
  app (`shell.openPath`, rejecting with its error). The page isn't
  trusted, so the main process first checks the path
  (`app/src/openPath.ts`, `checkOpenPath`, tested): after resolving
  symlinks it must be an existing regular file (no folders, so no `.app`
  bundles), with no executable bit, not of a type macOS would run,
  install, mount or follow when opened (a deny list: `.command`, `.sh`,
  `.py`, `.jar`, `.pkg`, `.dmg`, `.webloc`, archives…), inside a git
  worktree's working tree (`git rev-parse --show-toplevel` in its folder;
  not in `.git`) whose repo is a project stored in `data.json` (its
  `describeProject` id). Links in task bodies
  (`web/src/components/Markdown.tsx`) open through these: absolute
  `http:`/`https:`/`mailto:` URLs through `openExternal`; repo-relative
  paths (`web/src/repoLink.ts`, `resolveRepoLink`: no scheme, not
  starting with `/`, `#` or `?`, never leaving the folder through `../`;
  `#fragment` and `?query` dropped) resolve against the task's worktree
  root and open through `openPath` when it isn't `null`. Everything else
  (`#anchors`, `../` paths, repo paths in the browser) is plain text. As
  a safety net, every Electron window's
  `setWindowOpenHandler` denies new app windows and passes
  `http:`/`https:` URLs to the system browser, so a stray
  `target="_blank"` or `window.open` never opens an app window. And
  `copyToClipboard(text)` (plain text; the task ids, above): Electron
  writes it from the main process (`clipboard.writeText` over IPC; a
  sandboxed preload has no `clipboard`, and the handler rejects anything
  but a string), the browser with `navigator.clipboard.writeText`, which
  only exists in a secure context (HTTPS or `localhost`), so elsewhere it
  rejects. And `readDashboard(projectId)` (the text stored for a project's
  dashboard setup, or `null`) and `writeDashboard(projectId, setup)` (text;
  `null` removes it, whatever's there; anything else first checks what it
  would overwrite, and rejects with the reason): the web owns the text's
  form, each host only keeps it, by project id (above, Dashboard setup).
  Over IPC the reason comes back as a value, and the preload turns it into
  a rejection, since Electron wraps a rejection's message in its own
  text. To add a
  function, add it to `Native` and implement it in
  both preloads. Electron-only work goes over IPC: name the channel in
  `IpcChannel` (`app/src/ipc.ts`), call `ipcRenderer.invoke(channel)` in
  the preload and answer with `ipcMain.handle(channel, …)` in `main.ts`, as
  `pickFolder`, `openExternal`, `openPath`, `copyToClipboard`,
  `readDashboard` and `writeDashboard` do.
- **`app`**: Electron, a thin wrapper: it starts the server and opens
  windows. The main process forks the server as a **utility process**
  (`utilityProcess.fork` of `dist/server.cjs`, in both `dev` and `start`),
  sends it the options (port from `SERVER_PORT`, default 3000; `webRoot`
  `web/dist/electron`; `dataDir` `app.getPath('userData')`), waits for its
  `ready` message, then opens a window at `http://localhost:<port>/`. It
  kills the server on `will-quit`, and logs it if the server exits on its
  own (no restart yet). If the server can't start, the app logs why and
  quits. In `dev` the window loads Vite instead
  (`RENDERER_URL`, port 5174). Every window gets the preload
  `dist/preload.electron.cjs`, bundled by esbuild next to `main.cjs`, which
  provides `window.native`. Everything else the web needs goes over the
  websocket or HTTP.
- **Packaging (`package` script):** electron-builder, configured in the
  `build` field of `packages/app/package.json`. Minimal: macOS `dmg` only,
  ad-hoc signed (`identity: "-"`, hardened runtime off, no notarization).
  The app contains only the three `dist/*.cjs` bundles (no
  `node_modules`, so the workspace packages are `devDependencies`); the web
  build is copied to `Resources/web`, which `main.ts` uses as `webRoot` when
  `app.isPackaged`. The icon is `build/icon.png` (electron-builder's default
  path), rendered from `build/icon.svg`: re-render it after editing the SVG
  (ImageMagick's SVG renderer drops the gradient; a browser render keeps
  the transparent corners). `electron` is pinned to an exact version because
  electron-builder can't read a range. The packaged app also uses port 3000
  (`SERVER_PORT`), so it can't run alongside a dev server on that port.
- **Building a version** (the user's rule): every time the user asks to
  build the app, in this order:
  1. Read what changed since the last tag (`git describe --tags --abbrev=0`,
     then `git log <tag>..HEAD` and the diff), and pick the semantic
     versioning bump: minor if anything adds or changes what the product
     does, patch if it's only fixes or chores, major only for a breaking
     change, confirmed with the user first. Task `type`s are a quick signal.
  2. Set `version` in `packages/app/package.json`, the only real version
     (the other packages stay `0.0.0`).
  3. Commit that to `main`, with the subject `Release <version>`.
  4. Add an annotated tag `v<version>` on that commit.
  5. Push both (`git push origin main v<version>`; the user approved this
     for the version commit and its tag only). Worker branches start from
     local `main`, so an unpushed version commit would show up in their PR
     diffs.
  6. Build: `yarn workspace @monorepo/app package` (the `.dmg` is in
     `packages/app/release`).

## Running

```bash
yarn workspace @monorepo/app dev          # Electron + Vite HMR + main rebuild/restart
yarn workspace @monorepo/app start        # production-like build, then Electron
yarn workspace @monorepo/app package      # build, then a macOS .dmg in packages/app/release
yarn workspace @monorepo/server dev       # server alone (tsx watch), serves web/dist/browser
yarn workspace @monorepo/web dev:browser  # web with HMR in a browser, needs the server
yarn workspace @monorepo/web build:browser   # → web/dist/browser
yarn workspace @monorepo/web build:electron  # → web/dist/electron (the app's build does this)
```

- Ports: server 3000 (`SERVER_PORT` in app, `PORT` in server); Vite 5173 for
  `dev:browser` and 5174 for `dev:electron` (used by the app's `dev`), both
  with `--strictPort`. Check that the ones you need are free first. Vite's
  proxy targets `SERVER_PORT` (default 3000).
- The server alone serves the dashboard from `WEB_ROOT` (default
  `packages/web/dist/browser`); run `yarn workspace @monorepo/web
  build:browser` first.
- **A fresh data folder has no projects.** Add one with `curl` (any
  folder inside a git repo), then open `/projects/<id>` from the welcome
  page:

  ```bash
  curl -X POST localhost:3000/api/projects \
    -H 'Content-Type: application/json' -d "{\"path\": \"$PWD\"}"
  ```

  For the app, use its `SERVER_PORT`. In `app dev`, the data folder is
  Electron's `userData` for the app's name.
- `DATA_DIR` sets the standalone server's data folder (default
  `~/.config/gittasker`). In Electron it's `app.getPath('userData')`.

## Conventions

- **Imports:** non-relative only, through each package's own alias:
  `@monorepo/<pkg>/src/<file>` (relative imports are a lint warning). A new
  package needs the `paths` alias in its `tsconfig.json`. Use `node:` prefixes
  for Node built-ins and `import type` for type-only imports.
- **Types:** `type`, not `interface`. The exception is declaration merging (e.g.
  `ImportMetaEnv`, `Window` in `web/src/env.d.ts`), with an eslint-disable
  comment.
- **Strict tsconfig** (`packages/tsconfig/configs/base.json`):
  - `erasableSyntaxOnly`: no constructor parameter properties, no enums.
  - `exactOptionalPropertyTypes`: use `x: T | undefined`, not `x?: T`, when
    assigning `undefined`.
  - `noUncheckedIndexedAccess`: array/record indexing may be `undefined`.
  - `noPropertyAccessFromIndexSignature`: use `process.env['X']`, not
    `process.env.X`.
  - `lib` is ES2022, so no `toSorted` and friends.
- **Formatting** is Prettier via ESLint (no semicolons, single quotes, 80
  columns). Run `npx eslint . --fix` in a package after editing.
- **Tests:** Vitest, in `filesystem`, `server`, `web` and `app` (`eslint`
  and `tsconfig` have no tests). A test sits next to its module as
  `src/<module>.vi.test.ts`; each package's `vitest.config.ts` includes only
  `**/*.vi.test.ts`, so a `.tsx` test would never run. Tests import through
  the package aliases, like other code. They test logic, not UI: they run in
  Node with no DOM, and no component is rendered. The web tests cover its
  pure modules (board grouping, fields and filters, closed columns, the pane tree, the
  board toolbar's steps, the Graph's traversal, depths, rows, layout, edge
  paths,
  edge hover, `blockedBy` cycles, unblocked tasks, root search and zoom,
  repo links, the fetch note, the
  dashboard setup's
  format, profiles and saving, the project
  store with a fake socket and fake timers, the Latest snapshot rule and
  drafts with made-up worktree and remote copies); the `Task` watcher,
  `checkOpenPath` and dashboard store tests use real temporary folders,
  and the `gitFetch`, remote task reader, worktree branch and final
  branch tests real temporary repos (a
  bare `origin` and two clones); the fetch schedule is tested with a fake fetch and fake timers. New logic comes with tests. The web's config
  extends `vite.config.ts` and pins `TZ` to `Europe/Warsaw`, so tests of
  local days give the same result on every machine.
- **Running tests:** `yarn test` runs each package's `test` script
  (`vitest run --project <package> --passWithNoTests`) through Turbo. One
  package: `yarn workspace @monorepo/<pkg> test`; one file: `npx vitest run
  src/<file>.vi.test.ts` in the package. Turbo replays a package's cached
  result while neither its own files nor those of the workspace packages
  it depends on have changed (Gotchas, "Turbo's lint and test caches"), so
  a change in `server` reruns the `web` and `app` tests too. A failing
  package doesn't stop the others (`--continue=dependencies-successful`).
  `yarn test --force` runs everything again.
- **New package checklist:** copy `package.json`, `tsconfig.json` and
  `vitest.config.ts` from a sibling (e.g. `filesystem`). Add `"types":
  ["node"]` + `@types/node` for Node code. Add it to the README structure list.
  Run `yarn install`.
- **Build tooling stays as inline `package.json` scripts** (CLI flags, script
  composition, env-var prefixes), not separate build-script files.
- **Commits:** the maintainer commits directly to `main`, with short
  imperative subjects. Commit only when asked.
- **Remote:** `origin` is the private GitHub repo `gtluszcz/gittasker`, with
  `main` as the default branch. **Task branches** (the user's words:
  "workers should now work on task branches tasks/<id>, when on task
  branches they should push every time they update the task file. They
  should never push by themselves when working on other branches"): a
  worker agent works on the branch `tasks/<task id>`, in a worktree the
  orchestrator creates for it before starting it (the user's words: "we
  go with our own worktree setup, they should appear under
  .agents/worktrees/<id>"): `git worktree add .agents/worktrees/<task id>
  -b tasks/<task id> main`, from the main checkout's root; the folder is
  in `.gitignore` and in the root ESLint config's ignores (with
  `.claude/worktrees/`, where worktrees made the old way live). The Agent tool's `isolation: "worktree"` isn't used
  any more, since it names the folder and the branch itself. The cost
  the user accepted: a worker started this way begins in the main
  checkout, so its prompt must give the worktree's path and tell it to
  `cd` there first and work only there (`orchestrating-tasks`). The
  worker never renames or creates branches. On that branch it commits and
  pushes every time it edits its task file (`git push -u origin
  tasks/<task id>`), so the task's state can be seen from the remote,
  where a teammate's dashboard reads it from (above, Remote branches). **Worker agents open a pull request** when
  their task is finished and the checks pass: from `tasks/<task id>`,
  against `main`, recording its
  number as the task's `pr` (`working-on-tasks` and `orchestrating-tasks`
  have the steps). **Screenshots on PRs** (the user's words: "i want our
  workers to do screenshots of affected changes and attach them to PRs
  using gh --attach"; a rule of this repo only, so it's here and not in
  the skills: "the screenshot thing is local to this repo"): a worker
  whose task changes anything the dashboard shows takes screenshots of
  the changed parts in the real app, as it is after its last change, and
  attaches them to its PR with `--attach`: `gh pr create --attach
  './board.png#The board with the new filter'`, the flag repeated per
  file, the text after `#` saying what the image shows; `gh pr edit
  <number> --attach` adds one to a PR that's already open, e.g. after a
  fix. One per state worth seeing: the light and the dark theme when
  colours changed, each layout or view the change touches, before and
  after where that helps, sized so the change is easy to find. They're
  taken in the worker's one-off real-app check, saved outside its
  worktree and never committed. A task with nothing to see gets none,
  and the PR body says so. A worker that can't take or attach them says
  so in its `DONE:` message and still opens the PR. The orchestrator
  puts this in the worker's prompt and, when the worker finishes, checks
  the PR has them.
  They
  never merge it; the maintainer merges, or tells the orchestrator to.
  On any other branch (`main`, or one that isn't `tasks/<task id>`) an
  agent never pushes on its own, only when told to; the main session's
  pushes the user approved stay as they are (the version commit and its
  tag, below, Building a version).

## Verify before finishing

```bash
yarn lint   # tsc + eslint in every package, plus root
yarn test
```

## Gotchas

- **A new worktree has no `node_modules`:** run `yarn install` in it
  before `yarn lint` or `yarn test`. Without it, tools resolve packages
  from the main checkout, and `npx vitest` quietly tests the main
  checkout's code.
- **Yarn 4 script shell:** `A=1 cmd1 && cmd2` sets `A` only for `cmd1`.
  `export` and `( … )` groups are not supported.
- **`tsx` runs packages without `"type": "module"` as CommonJS**, so top-level
  `await` fails there. `server/src/index.ts` uses `.then()` for that reason.
- **Type check in `lint`:** a `tsconfig.json` with only `references`
  (`"files": []`, as in `web` and the root) checks nothing under `tsc -p`,
  and passes. Those two run `tsc -b --noEmit`, which checks every
  referenced config; the other packages' configs list their files and use
  `tsc -p tsconfig.json --noEmit`. `tsc -b` writes `.tsbuildinfo` files,
  so each referenced config sets `tsBuildInfoFile` under `node_modules/.tmp`
  (the configs' `noEmit` makes it re-check everything on every run anyway).
- **Turbo's lint and test caches** (`turbo.json`): a package's `lint`
  and `test` depend on the `transit` task (no script; `dependsOn:
  ["^transit"]`), so their hashes cover the files of the workspace
  packages it depends on, directly or not (`packages/tsconfig` included,
  so a shared tsconfig change reruns everything). `lint`'s `inputs` add
  the root `eslint.config.ts` and `packages/eslint/src`, which every
  package's ESLint uses; `test`'s add the root `vitest.config.ts`. It
  follows `package.json`, not imports: `app` lists `web`, so a change in
  `web` reruns `app`'s tests too. A package that imports another
  workspace package must list it in its `package.json`, or a change
  there won't rerun its lint and tests. `--force` skips the cache.
- **Electron bundles:** esbuild builds `packages/app/dist/main.cjs`,
  `preload.electron.cjs` and `server.cjs` (from `src/server.electron.ts`, via
  the `server=` entry name) in one `build:main`. `server.cjs` includes the
  `server` and `filesystem` sources, which is why Node never has to resolve
  the extensionless `@monorepo/*/src/...` imports at runtime. Only `electron`
  is external. Use `--watch=forever` under `concurrently`: plain `--watch`
  exits when stdin closes.
- **electronmon** restarts Electron only for files it counts as main-process
  files: those `main.cjs` `require`s, plus every command-line argument that
  resolves to a file. `server.cjs` is forked, not required, so `dev:electron`
  runs `electronmon . dist/server.cjs` (Electron ignores the extra argument).
  Any other change under `packages/app` (e.g. the preload) only reloads the
  windows. esbuild doesn't rewrite unchanged output, so a comment-only edit
  restarts nothing.
- **The Electron binary download** may not run during `yarn add`. If
  `node_modules/electron/path.txt` is missing, run
  `node node_modules/electron/install.js`.
- **Killing dev servers:** Vite runs as `node …/vite.js`, so
  `pkill -f 'vite --port'` won't match it. Kill by port
  (`lsof -tiTCP:<port> -sTCP:LISTEN`) and check the parent chain for leftover
  `yarn` processes.
- **Editors that save via rename-and-replace** break `fs.watch` on a file.
  `Task` re-arms its watcher on `rename` for this reason.
