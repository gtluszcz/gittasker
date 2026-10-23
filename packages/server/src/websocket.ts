import type { Server } from 'node:http'
import { WebSocket, WebSocketServer } from 'ws'
import type { Project } from '@monorepo/filesystem/src/project'
import {
  serializeTask,
  serializeWorktree,
  type TaskDto,
  type WorktreeDto,
} from '@monorepo/server/src/serialize'

export type ServerMessage =
  | { type: 'snapshot'; worktrees: WorktreeDto[] }
  | { type: 'worktree.added'; worktree: WorktreeDto }
  | { type: 'worktree.removed'; worktreePath: string }
  | { type: 'task.added'; worktreePath: string; task: TaskDto }
  | { type: 'task.changed'; worktreePath: string; task: TaskDto }
  | { type: 'task.removed'; worktreePath: string; taskId: string }

function send(socket: WebSocket, message: ServerMessage) {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
}

// Pushes every Project event to connected clients; each new client first
// receives a snapshot so it doesn't need a separate REST call.
export function attachWebSocket(server: Server, project: Project) {
  const wss = new WebSocketServer({ server, path: '/ws' })

  const broadcast = (message: ServerMessage) => {
    wss.clients.forEach((socket) => {
      send(socket, message)
    })
  }

  wss.on('connection', (socket) => {
    send(socket, {
      type: 'snapshot',
      worktrees: [...project.worktrees.values()].map(serializeWorktree),
    })
  })

  project.on('worktree.added', (worktree) => {
    broadcast({ type: 'worktree.added', worktree: serializeWorktree(worktree) })
  })
  project.on('worktree.removed', (worktree) => {
    broadcast({ type: 'worktree.removed', worktreePath: worktree.path })
  })
  project.on('task.added', (task, worktree) => {
    broadcast({
      type: 'task.added',
      worktreePath: worktree.path,
      task: serializeTask(task),
    })
  })
  project.on('task.changed', (task, worktree) => {
    broadcast({
      type: 'task.changed',
      worktreePath: worktree.path,
      task: serializeTask(task),
    })
  })
  project.on('task.removed', (task, worktree) => {
    broadcast({
      type: 'task.removed',
      worktreePath: worktree.path,
      taskId: task.id,
    })
  })

  return wss
}
