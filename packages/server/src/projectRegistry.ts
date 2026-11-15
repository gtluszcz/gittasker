import { readFinalBranch } from '@monorepo/filesystem/src/finalBranch'
import { Project } from '@monorepo/filesystem/src/project'
import {
  createRemoteTaskReader,
  selectRemoteTasks,
  tasksOnBranch,
} from '@monorepo/filesystem/src/remoteTasks'
import { createFetchSchedule } from '@monorepo/server/src/fetchSchedule'
import type { FetchSchedule } from '@monorepo/server/src/fetchSchedule'
import { gitFetch } from '@monorepo/server/src/gitFetch'
import { githubUrl } from '@monorepo/server/src/githubUrl'
import type {
  ProjectDto,
  RemoteTaskDto,
  ServerMessage,
} from '@monorepo/server/src/messages'
import {
  describeProject,
  projectOrigin,
} from '@monorepo/server/src/projectInfo'
import {
  serializeRemoteTask,
  serializeTask,
  serializeWorktree,
} from '@monorepo/server/src/serialize'

// One connection's way to receive its project's messages
export type Client = (message: ServerMessage) => void

export type ProjectRegistry = {
  // Counts `client` as a user of project `id` (stored at `path`), starting
  // the project's watcher if it's the first, and returns the snapshot to
  // send it first. From then on `client` gets every event of that project
  // until `release`. Throws if the watcher can't start.
  acquire: (id: string, path: string, client: Client) => ServerMessage
  // Uncounts `client`; the last one out stops the watcher at once (no grace
  // period, so a page reload stops and restarts it). A no-op for a client
  // that isn't counted.
  release: (id: string, client: Client) => void
  // Fetches project `id`'s `origin` remote at once, if it's being watched
  // and has one (a no-op while a fetch is running). The outcome reaches the
  // project's clients as `fetch.changed` messages.
  fetchNow: (id: string) => 'started' | 'notWatched' | 'noOrigin'
  // Stops every watcher (server shutdown).
  closeAll: () => void
}

type Entry = {
  project: Project
  dto: ProjectDto
  clients: Set<Client>
  // The fetching of the project's `origin` remote, for as long as it's
  // watched; `undefined` with no `origin`
  fetching: FetchSchedule | undefined
  // The tasks on the `origin` remote's branches, one copy per task, as
  // last read; empty with no `origin` and until the first read ends
  remoteTasks: RemoteTaskDto[]
}

// The projects being watched: one `Project` per id, shared by all of that
// id's connections, and only while at least one is connected. A watched
// project's `origin` remote is also kept fetched (`fetchSchedule.ts`), the
// one thing the server changes in a repo: `fetch` does one fetch of the
// repo at a path (`gitFetch`; tests could pass another). The task files on
// that remote's branches are read from git when the watching starts and
// after every fetch that succeeds (`remoteTasks.ts` in `filesystem`).
export function createProjectRegistry(
  fetch: (path: string, signal: AbortSignal) => Promise<void> = (
    path,
    signal
  ) => gitFetch(path, { signal })
): ProjectRegistry {
  const entries = new Map<string, Entry>()

  const start = (id: string, path: string): Entry => {
    // First, so a missing folder or a non-repo fails with git's own message
    // before `Project` starts any watchers.
    const { name } = describeProject(path)
    // Read once per watch: a changed `origin` shows after the project is
    // watched again (e.g. a page reload)
    const origin = projectOrigin(path)
    // Also once per watch
    const finalBranch = readFinalBranch(path)
    const dto: ProjectDto = {
      id,
      name,
      githubUrl: origin === null ? null : githubUrl(origin),
      finalBranch,
    }
    const project = new Project(path)
    const clients = new Set<Client>()

    const broadcast = (message: ServerMessage) => {
      for (const client of clients) client(message)
    }
    const entry: Entry = {
      project,
      dto,
      clients,
      fetching: undefined,
      remoteTasks: [],
    }
    if (origin !== null) {
      // The remote's task files, read again from git's objects; clients
      // hear of it only when the result differs. A read that fails (the
      // repo is gone) keeps the last result.
      const reader = createRemoteTaskReader(path)
      let sent = '[]'
      const readRemoteTasks = async () => {
        try {
          const branches = await reader.read()
          const onFinalBranch = tasksOnBranch(branches, `origin/${finalBranch}`)
          const remoteTasks = selectRemoteTasks(branches).map((copy) =>
            serializeRemoteTask(copy, onFinalBranch)
          )
          const text = JSON.stringify(remoteTasks)
          // Not after the watching stopped, and not for the same list
          if (entries.get(id) !== entry || text === sent) return
          sent = text
          entry.remoteTasks = remoteTasks
          broadcast({ type: 'remote.changed', remoteTasks })
        } catch (error) {
          console.error(`Can't read project ${id}'s remote branches:`, error)
        }
      }
      // The branches as they are now, without waiting for a fetch, and
      // without holding up the first snapshot: it reaches the clients as
      // a `remote.changed` soon after
      void readRemoteTasks()
      // Starts the first fetch at once, without waiting for it: the first
      // client's snapshot says it's running. A fetch counts as running
      // until what it brought has been read.
      entry.fetching = createFetchSchedule({
        fetch: async (signal) => {
          await fetch(path, signal)
          await readRemoteTasks()
        },
        onChange: (state) => {
          broadcast({ type: 'fetch.changed', fetch: state })
        },
      })
    }
    project.on('worktree.added', (worktree) => {
      broadcast({
        type: 'worktree.added',
        worktree: serializeWorktree(worktree),
      })
    })
    project.on('worktree.removed', (worktree) => {
      broadcast({ type: 'worktree.removed', worktreePath: worktree.path })
    })
    project.on('worktree.changed', (worktree) => {
      broadcast({
        type: 'worktree.changed',
        worktreePath: worktree.path,
        branch: worktree.branch,
      })
    })
    project.on('task.added', (task, worktree) => {
      broadcast({
        type: 'task.added',
        worktreePath: worktree.path,
        task: serializeTask(task),
      })
    })
    project.on('task.changed', (task, worktree) => {
      broadcast({
        type: 'task.changed',
        worktreePath: worktree.path,
        task: serializeTask(task),
      })
    })
    project.on('task.removed', (task, worktree) => {
      broadcast({
        type: 'task.removed',
        worktreePath: worktree.path,
        taskId: task.id,
      })
    })

    console.log(`Watching project ${id} at ${path}`)
    return entry
  }

  const stop = (id: string, entry: Entry) => {
    entry.project.unwatch()
    // Also stops a fetch in progress
    entry.fetching?.stop()
    entries.delete(id)
    console.log(`Stopped watching project ${id}`)
  }

  return {
    acquire: (id, path, client) => {
      let entry = entries.get(id)
      if (entry === undefined) {
        entry = start(id, path)
        entries.set(id, entry)
      }
      entry.clients.add(client)
      return {
        type: 'snapshot',
        project: entry.dto,
        worktrees: [...entry.project.worktrees.values()].map(serializeWorktree),
        fetch: entry.fetching?.getState() ?? null,
        remoteTasks: entry.remoteTasks,
      }
    },
    fetchNow: (id) => {
      const entry = entries.get(id)
      if (entry === undefined) return 'notWatched'
      if (entry.fetching === undefined) return 'noOrigin'
      entry.fetching.fetchNow()
      return 'started'
    },
    release: (id, client) => {
      const entry = entries.get(id)
      if (!entry?.clients.delete(client)) return
      if (entry.clients.size === 0) stop(id, entry)
    },
    closeAll: () => {
      for (const [id, entry] of entries) stop(id, entry)
    },
  }
}
