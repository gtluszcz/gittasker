import { createServer } from 'node:http'
import { Project } from '@monorepo/filesystem/src/project'
import { createApp } from '@monorepo/server/src/app'
import { attachWebSocket } from '@monorepo/server/src/websocket'

const port = Number(process.env['PORT'] ?? 3000)
const projectPath = process.env['PROJECT_PATH'] ?? process.cwd()

const project = new Project(projectPath)
const server = createServer(createApp(project))
const wss = attachWebSocket(server, project)

server.listen(port, () => {
  console.log(`Server listening on http://localhost:${String(port)}`)
  console.log(`Watching project at ${projectPath}`)
})

process.on('SIGINT', () => {
  project.unwatch()
  wss.close()
  server.close()
  process.exit(0)
})
