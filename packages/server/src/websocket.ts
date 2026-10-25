import type { IncomingMessage, Server } from 'node:http'
import { WebSocket, WebSocketServer } from 'ws'
import type { DataStore } from '@monorepo/server/src/dataStore'
import { CloseCode } from '@monorepo/server/src/messages'
import type { ServerMessage } from '@monorepo/server/src/messages'
import type {
  Client,
  ProjectRegistry,
} from '@monorepo/server/src/projectRegistry'

function send(socket: WebSocket, message: ServerMessage) {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
}

// A close reason may be at most 123 bytes (UTF-8).
function closeReason(text: string): string {
  const bytes = new TextEncoder().encode(text)
  if (bytes.length <= 123) return text
  // Cut on a whole character: a cut through one decodes as U+FFFD (3 bytes)
  let end = 120
  while (end > 0 && ((bytes[end] ?? 0) & 0xc0) === 0x80) end--
  return `${new TextDecoder().decode(bytes.slice(0, end))}…`
}

// `/ws?project=<id>`: each connection watches one stored project. It gets
// that project's snapshot first, then only that project's events. Bad
// requests are closed with a `CloseCode` (`messages.ts`).
export function attachWebSocket(
  server: Server,
  store: DataStore,
  registry: ProjectRegistry
) {
  const wss = new WebSocketServer({ server, path: '/ws' })

  const connect = async (socket: WebSocket, request: IncomingMessage) => {
    const id = new URL(request.url ?? '/', 'http://localhost').searchParams.get(
      'project'
    )
    if (id === null || id === '') {
      socket.close(CloseCode.missingProject, 'Missing ?project=<id>')
      return
    }

    let path: string | undefined
    try {
      path = (await store.read()).projects[id]?.path
    } catch (error) {
      console.error(error)
      socket.close(
        CloseCode.watchFailed,
        closeReason(`Can't read the stored projects: ${String(error)}`)
      )
      return
    }
    if (path === undefined) {
      socket.close(CloseCode.projectNotFound, 'Project not found')
      return
    }
    // The page may have left while the data file was read.
    if (socket.readyState !== WebSocket.OPEN) return

    const client: Client = (message) => {
      send(socket, message)
    }
    let snapshot: ServerMessage
    try {
      snapshot = registry.acquire(id, path, client)
    } catch (error) {
      console.error(`Can't watch project ${id} at ${path}:`, error)
      socket.close(
        CloseCode.watchFailed,
        closeReason(`Can't watch ${path}: is it still a git repository?`)
      )
      return
    }
    socket.on('close', () => {
      registry.release(id, client)
    })
    send(socket, snapshot)
  }

  wss.on('connection', (socket, request) => {
    void connect(socket, request)
  })

  return wss
}
