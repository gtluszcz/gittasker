import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { createApp } from '@monorepo/server/src/app'
import { createDataStore } from '@monorepo/server/src/dataStore'
import { createProjectRegistry } from '@monorepo/server/src/projectRegistry'
import { attachWebSocket } from '@monorepo/server/src/websocket'

// Everything the server's host provides. Each host has its own entry file
// that builds these and starts the server: `server/src/index.ts`
// (standalone, from env vars) and `app/src/server.electron.ts` (Electron,
// from `main.ts`).
export type ServerOptions = {
  // The port to listen on; `0` picks a free one.
  port: number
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

// Starts serving; resolves once listening. Nothing is watched until a page
// connects to a stored project (`/ws?project=<id>`).
export function startServer({
  port,
  webRoot,
  dataDir,
}: ServerOptions): Promise<RunningServer> {
  const store = createDataStore(dataDir)
  const registry = createProjectRegistry()
  const server = createServer(createApp(webRoot, store, registry))
  const wss = attachWebSocket(server, store, registry)

  const close = () => {
    registry.closeAll()
    // `wss.close()` leaves open sockets alone, and `server.close()` waits
    // for them.
    wss.clients.forEach((socket) => {
      socket.terminate()
    })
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
