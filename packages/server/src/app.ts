import { extname } from 'node:path'
import express from 'express'
import type { DataStore } from '@monorepo/server/src/dataStore'
import type { ProjectRegistry } from '@monorepo/server/src/projectRegistry'
import { createProjectsRouter } from '@monorepo/server/src/projectsRouter'

// `webRoot`: a built web app (`packages/web/dist/<target>`) to serve at `/`;
// without it, only the API is served. `store`: the server's data
// (`<dataDir>/data.json`, see `ServerOptions`). `registry`: the projects
// being watched.
export function createApp(
  webRoot: string | undefined,
  store: DataStore,
  registry: ProjectRegistry
) {
  const app = express()

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true })
  })

  app.use('/api/projects', createProjectsRouter(store, registry))

  if (webRoot !== undefined) {
    app.use(express.static(webRoot))
    // The web routes with real paths (`/projects/<id>`), so any other page
    // request gets `index.html` and the web's router takes over. `/api` and
    // `/ws` stay the server's, and so do paths with a file extension (a
    // missing script stays a 404 instead of becoming HTML).
    app.get(/^\/(?!api(?:\/|$)|ws(?:\/|$))/, (req, res, next) => {
      if (extname(req.path) !== '') {
        next()
        return
      }
      res.sendFile('index.html', { root: webRoot })
    })
  }

  return app
}
