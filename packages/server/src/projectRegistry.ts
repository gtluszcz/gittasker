import { Project } from '@monorepo/filesystem/src/project'
import type { ProjectDto, ServerMessage } from '@monorepo/server/src/messages'
import {
  describeProject,
  projectGithubUrl,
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
  // Stops every watcher (server shutdown).
  closeAll: () => void
}

type Entry = { project: Project; dto: ProjectDto; clients: Set<Client> }

// The projects being watched: one `Project` per id, shared by all of that
// id's connections, and only while at least one is connected.
export function createProjectRegistry(): ProjectRegistry {
  const entries = new Map<string, Entry>()

  const start = (id: string, path: string): Entry => {
    // First, so a missing folder or a non-repo fails with git's own message
    // before `Project` starts any watchers.
    const { name } = describeProject(path)
    // Read once per watch: a changed `origin` shows after the project is
    // watched again (e.g. a page reload)
    const dto: ProjectDto = { id, name, githubUrl: projectGithubUrl(path) }
    const project = new Project(path)
    const clients = new Set<Client>()
    const entry: Entry = { project, dto, clients }

    const broadcast = (message: ServerMessage) => {
      for (const client of clients) client(message)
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
      }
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
