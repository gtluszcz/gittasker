import { homedir } from 'node:os'
import { join } from 'node:path'
import { startServer } from '@monorepo/server/src/server'
import type { ServerOptions } from '@monorepo/server/src/server'

// The server's standalone entry (`server dev` and `server start`): options
// from env vars, logs to the console, stops on `SIGINT`.
const options: ServerOptions = {
  port: Number(process.env['PORT'] ?? 3000),
  projectPath: process.env['PROJECT_PATH'] ?? process.cwd(),
  // The built web app; by default the web package's browser build
  // (`__dirname` is `packages/server/src`).
  webRoot: process.env['WEB_ROOT'] ?? join(__dirname, '../../web/dist/browser'),
  dataDir: process.env['DATA_DIR'] ?? join(homedir(), '.config', 'gittasker'),
}

void startServer(options).then((server) => {
  console.log(`Server listening on http://localhost:${String(server.port)}`)
  console.log(`Watching project at ${options.projectPath}`)
  console.log(`Serving web app from ${String(options.webRoot)}`)
  console.log(`Data folder: ${options.dataDir}`)

  process.on('SIGINT', () => {
    server.close()
    process.exit(0)
  })
})
