import { useEffect, useState } from 'react'
import type { ServerMessage, WorktreeDto } from '@monorepo/server/src/messages'

export type ConnectionStatus = 'connecting' | 'open' | 'closed'

// The server serves this page (in dev, Vite proxies to it), so it is at the
// page's own address.
const SERVER_WS_URL = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`
const RECONNECT_DELAY_MS = 1000

function applyMessage(
  worktrees: WorktreeDto[],
  message: ServerMessage
): WorktreeDto[] {
  switch (message.type) {
    case 'snapshot':
      return message.worktrees
    case 'worktree.added':
      return [
        ...worktrees.filter((w) => w.path !== message.worktree.path),
        message.worktree,
      ]
    case 'worktree.removed':
      return worktrees.filter((w) => w.path !== message.worktreePath)
    case 'task.added':
    case 'task.changed':
      return worktrees.map((w) =>
        w.path === message.worktreePath
          ? {
              ...w,
              tasks: [
                ...w.tasks.filter((t) => t.id !== message.task.id),
                message.task,
              ],
            }
          : w
      )
    case 'task.removed':
      return worktrees.map((w) =>
        w.path === message.worktreePath
          ? { ...w, tasks: w.tasks.filter((t) => t.id !== message.taskId) }
          : w
      )
  }
}

// Keeps a live copy of the server's worktrees, reconnecting whenever the
// connection drops. Every (re)connect starts with a fresh snapshot.
export function useProject() {
  const [worktrees, setWorktrees] = useState<WorktreeDto[]>([])
  const [status, setStatus] = useState<ConnectionStatus>('connecting')

  useEffect(() => {
    let socket: WebSocket | undefined
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined
    let disposed = false

    const connect = () => {
      setStatus('connecting')
      socket = new WebSocket(SERVER_WS_URL)

      socket.onopen = () => {
        setStatus('open')
      }
      socket.onmessage = (event: MessageEvent<string>) => {
        const message = JSON.parse(event.data) as ServerMessage
        setWorktrees((current) => applyMessage(current, message))
      }
      socket.onclose = () => {
        if (disposed) return
        setStatus('closed')
        reconnectTimer = setTimeout(connect, RECONNECT_DELAY_MS)
      }
    }

    connect()

    return () => {
      disposed = true
      clearTimeout(reconnectTimer)
      if (socket === undefined) return
      const current = socket
      current.onmessage = null
      // Closing a socket mid-handshake makes the browser drop the connection,
      // which Vite's dev proxy logs as an EPIPE/ECONNRESET stack trace. This
      // happens on every load in dev, since StrictMode runs effects twice; so
      // let the handshake finish and close cleanly then.
      if (current.readyState === WebSocket.CONNECTING) {
        current.onopen = () => {
          current.close()
        }
      } else {
        current.close()
      }
    }
  }, [])

  return { worktrees, status }
}
