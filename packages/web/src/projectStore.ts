import type {
  ProjectDto,
  ServerMessage,
  WorktreeDto,
} from '@monorepo/server/src/messages'

export type ConnectionStatus = 'connecting' | 'open' | 'closed'

// Immutable: every change makes a new object, so the reference changes only
// when the state does (as `useSyncExternalStore` requires).
export type ProjectState = {
  // Which project the server watches; `undefined` until the first snapshot
  readonly project: ProjectDto | undefined
  readonly worktrees: readonly WorktreeDto[]
  readonly status: ConnectionStatus
}

export type ProjectStore = {
  getState: () => ProjectState
  subscribe: (listener: () => void) => () => void
  // Resolves with the project once the first snapshot has arrived (and stays
  // resolved across reconnects), so route loaders can wait for data.
  ready: Promise<ProjectDto>
  // Closes the socket for good and stops reconnecting
  close: () => void
}

export type ProjectStoreOptions = {
  url: string
  reconnectDelayMs?: number
  createSocket?: (url: string) => WebSocket
}

const RECONNECT_DELAY_MS = 1000

export function applyMessage(
  worktrees: readonly WorktreeDto[],
  message: ServerMessage
): readonly WorktreeDto[] {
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

// Keeps a live copy of the server's project over one websocket, reconnecting
// whenever the connection drops. Every (re)connect starts with a fresh
// snapshot. The socket opens on creation and lives until `close()`;
// subscribers coming and going never touch it.
export function createProjectStore({
  url,
  reconnectDelayMs = RECONNECT_DELAY_MS,
  createSocket = (socketUrl) => new WebSocket(socketUrl),
}: ProjectStoreOptions): ProjectStore {
  let state: ProjectState = {
    project: undefined,
    worktrees: [],
    status: 'connecting',
  }
  let resolveReady: (project: ProjectDto) => void = () => undefined
  const ready = new Promise<ProjectDto>((resolve) => {
    resolveReady = resolve
  })
  const listeners = new Set<() => void>()
  let socket: WebSocket | undefined
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined
  let closed = false

  const setState = (next: Partial<ProjectState>) => {
    if (
      (next.project ?? state.project) === state.project &&
      (next.worktrees ?? state.worktrees) === state.worktrees &&
      (next.status ?? state.status) === state.status
    ) {
      return
    }
    state = { ...state, ...next }
    for (const listener of listeners) listener()
  }

  const connect = () => {
    setState({ status: 'connecting' })
    const current = createSocket(url)
    socket = current

    current.onopen = () => {
      setState({ status: 'open' })
    }
    current.onmessage = (event: MessageEvent<string>) => {
      const message = JSON.parse(event.data) as ServerMessage
      if (message.type === 'snapshot') {
        setState({ project: message.project, worktrees: message.worktrees })
        resolveReady(message.project)
      } else {
        setState({ worktrees: applyMessage(state.worktrees, message) })
      }
    }
    current.onclose = () => {
      if (closed) return
      setState({ status: 'closed' })
      reconnectTimer = setTimeout(connect, reconnectDelayMs)
    }
  }

  connect()

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    ready,
    close: () => {
      closed = true
      clearTimeout(reconnectTimer)
      socket?.close()
    },
  }
}

// The server serves this page (in dev, Vite proxies to it), so it is at the
// page's own address.
function serverWsUrl(): string {
  const protocol = location.protocol === 'https:' ? 'wss' : 'ws'
  return `${protocol}://${location.host}/ws`
}

// When Vite hot-replaces this module, the new copy opens its own socket, so it
// closes the old copy's, which it finds in `hot.data` (kept per module across
// updates). `hot.dispose` won't do: Vite runs it only for the module that
// accepts the update (a component importing this one), not here.
type HotData = { projectStore?: ProjectStore }
const hotData = import.meta.hot?.data as HotData | undefined
hotData?.projectStore?.close()

let projectStore: ProjectStore | undefined

// The page's one project store, created (and connected) on first use. The
// router gets it once, as context (`router.tsx`); components and loaders take
// it from there. Later there may be one store per project id.
export function getProjectStore(): ProjectStore {
  if (projectStore === undefined) {
    projectStore = createProjectStore({ url: serverWsUrl() })
    if (hotData) hotData.projectStore = projectStore
  }
  return projectStore
}
