import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { Project } from '@monorepo/filesystem/src/project'
import { createApp } from '@monorepo/server/src/app'
import { describeProject } from '@monorepo/server/src/projectInfo'
import { attachWebSocket } from '@monorepo/server/src/websocket'

// Everything the server's host provides. Each host has its own entry file
// that builds these and starts the server: `server/src/index.ts`
// (standalone, from env vars) and `app/src/server.electron.ts` (Electron,
// from `main.ts`).
export type ServerOptions = {
  // The port to listen on; `0` picks a free one.
  port: number
  // Any folder inside the git repo to watch.
  projectPath: string
  // Folder of the built web app to serve at `/`; `undefined` serves only the
  // API.
  webRoot: string | undefined
  // Folder for the server's own files: `data.json` with the stored projects
  // (`/api/projects`). Created on the first write. Only one server may use a
  // folder at a time: writes are queued only within one process, so two
  // servers on one folder can overwrite each other's changes. The hosts'
  // defaults keep them apart (Electron: `userData`; standalone:
  // `~/.config/gittasker`).
  dataDir: string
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
  dataDir,
}: ServerOptions): Promise<RunningServer> {
  const project = new Project(projectPath)
  const server = createServer(createApp(webRoot, dataDir))
  const wss = attachWebSocket(server, project, describeProject(projectPath))

  const close = () => {
    project.unwatch()
    wss.close()
    server.close()
  }

  return new Promise((resolve, reject) => {
    // `ws` re-emits the HTTP server's errors (e.g. `EADDRINUSE`) on `wss`,
    // where an unhandled one would crash the process, so listen there.
    wss.once('error', (error) => {
      close()
      reject(error)
    })
    server.listen(port, () => {
      resolve({ port: (server.address() as AddressInfo).port, close })
    })
  })
}
