import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { Project } from '@monorepo/filesystem/src/project'
import { createApp } from '@monorepo/server/src/app'
import { attachWebSocket } from '@monorepo/server/src/websocket'

export type ServerOptions = {
  port: number
  projectPath: string
  // Folder of the built web app to serve at `/`; `undefined` serves only the
  // API.
  webRoot: string | undefined
}

export type RunningServer = {
  // The port actually listened on; differs from the requested one for `0`.
  port: number
  close: () => void
}

// Starts watching the project and serving it; resolves once listening.
export function startServer({
  port,
  projectPath,
  webRoot,
}: ServerOptions): Promise<RunningServer> {
  const project = new Project(projectPath)
  const server = createServer(createApp(webRoot))
  const wss = attachWebSocket(server, project)

  const close = () => {
    project.unwatch()
    wss.close()
    server.close()
  }

  return new Promise((resolve, reject) => {
    server.once('error', (error) => {
      close()
      reject(error)
    })
    server.listen(port, () => {
      resolve({ port: (server.address() as AddressInfo).port, close })
    })
  })
}
