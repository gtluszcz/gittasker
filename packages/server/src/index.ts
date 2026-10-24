import { join } from 'node:path'
import { startServer } from '@monorepo/server/src/server'

const port = Number(process.env['PORT'] ?? 3000)
const projectPath = process.env['PROJECT_PATH'] ?? process.cwd()
// The built web app; by default the web package's browser build
// (`__dirname` is `packages/server/src`).
const webRoot =
  process.env['WEB_ROOT'] ?? join(__dirname, '../../web/dist/browser')

void startServer({ port, projectPath, webRoot }).then((server) => {
  console.log(`Server listening on http://localhost:${String(server.port)}`)
  console.log(`Watching project at ${projectPath}`)
  console.log(`Serving web app from ${webRoot}`)

  process.on('SIGINT', () => {
    server.close()
    process.exit(0)
  })
})
