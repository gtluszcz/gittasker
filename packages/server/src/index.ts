import { startServer } from '@monorepo/server/src/server'

const port = Number(process.env['PORT'] ?? 3000)
const projectPath = process.env['PROJECT_PATH'] ?? process.cwd()

void startServer({ port, projectPath }).then((server) => {
  console.log(`Server listening on http://localhost:${String(server.port)}`)
  console.log(`Watching project at ${projectPath}`)

  process.on('SIGINT', () => {
    server.close()
    process.exit(0)
  })
})
