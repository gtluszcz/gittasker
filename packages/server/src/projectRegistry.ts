import { Project } from '@monorepo/filesystem/src/project'
import { createFetchSchedule } from '@monorepo/server/src/fetchSchedule'
import type { FetchSchedule } from '@monorepo/server/src/fetchSchedule'
import { gitFetch } from '@monorepo/server/src/gitFetch'
import { githubUrl } from '@monorepo/server/src/githubUrl'
import type { ProjectDto, ServerMessage } from '@monorepo/server/src/messages'
import {
  describeProject,
  projectOrigin,
} from '@monorepo/server/src/projectInfo'
import {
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
}

// The projects being watched: one `Project` per id, shared by all of that
// id's connections, and only while at least one is connected. A watched
// project's `origin` remote is also kept fetched (`fetchSchedule.ts`), the
// one thing the server changes in a repo: `fetch` does one fetch of the
// repo at a path (`gitFetch`; tests could pass another).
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
    const dto: ProjectDto = {
      id,
      name,
      githubUrl: origin === null ? null : githubUrl(origin),
    }
    const project = new Project(path)
    const clients = new Set<Client>()

    const broadcast = (message: ServerMessage) => {
      for (const client of clients) client(message)
    }
    // Starts the first fetch at once, without waiting for it: the first
    // client's snapshot says it's running
    const fetching =
      origin === null
        ? undefined
        : createFetchSchedule({
            fetch: (signal) => fetch(path, signal),
            onChange: (state) => {
              broadcast({ type: 'fetch.changed', fetch: state })
            },
          })
    const entry: Entry = { project, dto, clients, fetching }
    project.on('worktree.added', (worktree) => {
      broadcast({
        type: 'worktree.added',
        worktree: serializeWorktree(worktree),
      })
    })
    project.on('worktree.removed', (worktree) => {
      broadcast({ type: 'worktree.removed', worktreePath: worktree.path })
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
