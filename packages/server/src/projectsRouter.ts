import { statSync } from 'node:fs'
import { isAbsolute } from 'node:path'
import express from 'express'
import type { ErrorRequestHandler, Response } from 'express'
import type { ApiErrorDto, ProjectRecordDto } from '@monorepo/server/src/api'
import type { DataStore } from '@monorepo/server/src/dataStore'
import { DataFileError } from '@monorepo/server/src/dataStore'
import { describeProject } from '@monorepo/server/src/projectInfo'
import type { ProjectRegistry } from '@monorepo/server/src/projectRegistry'

// `/api/projects`: the projects the server remembers, stored in
// `<dataDir>/data.json`. A page watches one through `/ws?project=<id>`;
// `registry` has the watched ones, for the commands on them.
export function createProjectsRouter(
  store: DataStore,
  registry: ProjectRegistry
) {
  const router = express.Router()
  router.use(express.json())

  router.get('/', async (_req, res) => {
    await respond(res, async () => {
      const { projects } = await store.read()
      return Object.entries(projects).map(([id, { path }]) => toDto(id, path))
    })
  })

  router.get('/:id', async (req, res) => {
    await respond(res, async () => {
      const { projects } = await store.read()
      const project = projects[req.params.id]
      if (project === undefined) throw new HttpError(404, 'Project not found')
      return toDto(req.params.id, project.path)
    })
  })

  // Adding a path from a repo that's already stored returns the stored
  // project (200) instead of adding a duplicate (201).
  router.post('/', async (req, res) => {
    await respond(res, async () => {
      const body: unknown = req.body
      const path = isRecord(body) ? body['path'] : undefined
      if (typeof path !== 'string' || !isAbsolute(path)) {
        throw new HttpError(400, '"path" must be an absolute path')
      }
      // Slow work stays outside the store's queue.
      const id = identify(path)
      const { record, added } = await store.update((data) => {
        const stored = data.projects[id]
        if (stored !== undefined) {
          return { record: toDto(id, stored.path), added: false }
        }
        data.projects[id] = { path }
        return { record: toDto(id, path), added: true }
      })
      res.status(added ? 201 : 200)
      return record
    })
  })

  router.delete('/:id', async (req, res) => {
    await respond(res, async () => {
      const { id } = req.params
      const deleted = await store.update((data) => {
        if (data.projects[id] === undefined) return false
        // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
        delete data.projects[id]
        return true
      })
      if (!deleted) throw new HttpError(404, 'Project not found')
      res.status(204)
      return undefined
    })
  })

  // A command on a watched project: fetch its `origin` remote now, instead
  // of waiting for the next scheduled fetch. 202: the fetch has started (or
  // one was already running), and its progress and outcome go to the
  // project's pages over the websocket. 409 if no page has the project
  // open (nothing is fetched then) or it has no `origin`.
  router.post('/:id/fetch', async (req, res) => {
    await respond(res, async () => {
      const { id } = req.params
      const { projects } = await store.read()
      if (projects[id] === undefined) {
        throw new HttpError(404, 'Project not found')
      }
      const outcome = registry.fetchNow(id)
      if (outcome === 'notWatched') {
        throw new HttpError(409, 'The project isn’t open')
      }
      if (outcome === 'noOrigin') {
        throw new HttpError(409, 'The project has no origin remote')
      }
      res.status(202)
      return undefined
    })
  })

  // Errors from `express.json()`, such as a body that isn't valid JSON
  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    const status: unknown = isRecord(error) ? error['status'] : undefined
    if (typeof status === 'number' && status >= 400 && status < 500) {
      sendError(res, status, (error as Error).message)
      return
    }
    console.error(error)
    sendError(res, 500, 'Internal server error')
  }
  router.use(onError)

  return router
}

class HttpError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

// The project id for `path`, or a 400 if it isn't a folder in a git repo.
function identify(path: string): string {
  let isFolder = false
  try {
    isFolder = statSync(path).isDirectory()
  } catch {
    // Missing or unreadable: same answer as not a folder
  }
  if (!isFolder) throw new HttpError(400, `Not a folder: ${path}`)
  try {
    return describeProject(path).id
  } catch {
    throw new HttpError(400, `Not inside a git repository: ${path}`)
  }
}

function toDto(id: string, path: string): ProjectRecordDto {
  return { id, path }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

// Sends `handler`'s result as JSON (an empty body for `undefined`), or its
// error as an `ApiErrorDto`. A broken data file is a 500 that names the
// problem.
async function respond(res: Response, handler: () => Promise<unknown>) {
  try {
    const body = await handler()
    if (body === undefined) res.end()
    else res.json(body)
  } catch (error) {
    if (error instanceof HttpError) {
      sendError(res, error.status, error.message)
    } else if (error instanceof DataFileError) {
      console.error(error.message)
      sendError(res, 500, error.message)
    } else {
      console.error(error)
      sendError(res, 500, 'Internal server error')
    }
  }
}

function sendError(res: Response, status: number, error: string) {
  const body: ApiErrorDto = { error }
  res.status(status).json(body)
}
