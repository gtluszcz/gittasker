// Shared with the web package, so this file must not import anything
// Node-specific.

// A parsed task file, in the latest format version.
export type TaskContentDto = {
  title: string
  version: number
  status: TaskStatusDto
  // When the file was last edited (ISO 8601, UTC). Files from format
  // versions before 3 don't record it and get the fixed time version 3 was
  // introduced (`VERSION_3_INTRODUCED_AT` in
  // `filesystem/src/taskFile/migrations.ts`).
  updatedAt: string
  // For agents: what came out of the task, the packages it touches,
  // loosely connected task ids and its PR number. Files from format
  // versions before 4 have an empty summary, empty lists and no PR.
  summary: string
  areas: string[]
  related: string[]
  pr: number | null
  // What kind of work the task is. Files from format versions before 5 are
  // features.
  type: TaskTypeDto
  // When the file was created (ISO 8601, UTC). Files from format versions
  // before 6 don't record it and get the time of gittasker's first commit
  // (`GITTASKER_FIRST_COMMIT_AT` in
  // `filesystem/src/taskFile/migrations.ts`).
  createdAt: string
  // The parts of the product the task is about (`statistics`,
  // `card-subtitle`): lowercase letters, digits and hyphens, each once.
  // Files from format versions before 7 have none.
  tags: string[]
  // Ids of the tasks that must be finished before this one can be worked
  // on, each once. Whether they exist isn't checked. Files from format
  // versions before 8 have none.
  blockedBy: string[]
  description: string
}

// Where a task stands, from not planned yet to done.
export type TaskStatusDto =
  | 'backlog'
  | 'to_do'
  | 'in_progress'
  | 'finished'
  | 'cancelled'

// What kind of work a task is: a `feature` adds or changes what the product
// does, a `fix` corrects something that's wrong, a `chore` doesn't change
// what the product does (tooling, docs, dependencies, the repo).
export type TaskTypeDto = 'feature' | 'chore' | 'fix'

export type TaskDto = {
  id: string
  path: string
  // Either the parsed task or why its file couldn't be parsed
  content: { ok: true; value: TaskContentDto } | { ok: false; error: string }
}

export type WorktreeDto = {
  path: string
  // The branch checked out in it (`main`, `tasks/abc`); `null` on a
  // detached HEAD
  branch: string | null
  tasks: TaskDto[]
}

// A task's copy on the project's `origin` remote, which stands for all its
// copies there (`selectRemoteTasks` in `filesystem/src/remoteTasks.ts`
// picks it): read from a remote-tracking branch's tip in git, so there's
// no file on this machine. `task.path` is its path in the repo
// (`tasks/abc.md`).
export type RemoteTaskDto = {
  // The remote-tracking branch it's on, as git shows it: `origin/main`
  branch: string
  task: TaskDto
  // Whether the task has a copy on the remote's final branch
  // (`origin/<ProjectDto.finalBranch>`), this one or another, parsed or not
  onFinalBranch: boolean
}

// A watched project. `id` is short, URL-safe and stable: the
// same across restarts and for every worktree and subfolder of the repo.
export type ProjectDto = {
  id: string
  // For display: the repo folder's name
  name: string
  // The repo's page on GitHub (`https://github.com/owner/repo`), from its
  // `origin` remote; `null` with no `origin` or one that isn't on
  // github.com
  githubUrl: string | null
  // The project's final branch: a task with no copy on it is a draft. A
  // copy is on it when it's in a worktree on this branch or on `origin`'s
  // branch of this name. `main`, or `master` for a project with no `main`
  // (`filesystem/src/finalBranch.ts`), as the branches were when the
  // watching started.
  finalBranch: string
}

// Where the fetching of a watched project's `origin` remote stands
// (`fetchSchedule.ts`): the server fetches it when the project is opened,
// then 60 seconds after each fetch ends, and on `POST
// /api/projects/:id/fetch`.
export type FetchStateDto = {
  // A fetch is in progress
  running: boolean
  // When the last successful fetch ended (ISO 8601, UTC); `null` until one
  // has, since the project was opened (fetches made before that, or outside
  // gittasker, don't count)
  lastSuccessAt: string | null
  // Why the last finished fetch failed (git's own words, or that it timed
  // out); `null` if it succeeded or none has finished
  error: string | null
}

export type ServerMessage =
  | {
      type: 'snapshot'
      project: ProjectDto
      worktrees: WorktreeDto[]
      // `null`: the project has no `origin` remote, so it's never fetched
      fetch: FetchStateDto | null
      // One copy per task that's on a branch of the `origin` remote, as of
      // the last fetch, by id. Empty with no `origin`, and in the first
      // snapshot of a newly opened project, whose branches are still being
      // read: a `remote.changed` follows.
      remoteTasks: RemoteTaskDto[]
    }
  // The whole list again, whenever it has changed: after the project was
  // opened and after a successful fetch
  | { type: 'remote.changed'; remoteTasks: RemoteTaskDto[] }
  | { type: 'fetch.changed'; fetch: FetchStateDto }
  | { type: 'worktree.added'; worktree: WorktreeDto }
  | { type: 'worktree.removed'; worktreePath: string }
  // The worktree is on another branch (`null`: on none)
  | { type: 'worktree.changed'; worktreePath: string; branch: string | null }
  | { type: 'task.added'; worktreePath: string; task: TaskDto }
  | { type: 'task.changed'; worktreePath: string; task: TaskDto }
  | { type: 'task.removed'; worktreePath: string; taskId: string }

// Why the server closed a `/ws?project=<id>` socket. The web doesn't
// reconnect after any of these (a normal drop has no such code).
export const CloseCode = {
  // No `project` query parameter
  missingProject: 4400,
  // The id isn't a stored project (`/api/projects`)
  projectNotFound: 4404,
  // The project is stored, but it can't be watched (e.g. its folder is gone
  // or no longer a git repo). The close reason says why.
  watchFailed: 4500,
} as const

export type CloseCodeValue = (typeof CloseCode)[keyof typeof CloseCode]

// Whether `code` is one of `CloseCode`'s, which end a connection for good.
export function isFinalCloseCode(code: number): code is CloseCodeValue {
  return (Object.values(CloseCode) as number[]).includes(code)
}
