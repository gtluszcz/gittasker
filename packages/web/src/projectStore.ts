import { CloseCode, isFinalCloseCode } from '@monorepo/server/src/messages'
import type {
  CloseCodeValue,
  FetchStateDto,
  ProjectDto,
  RemoteTaskDto,
  ServerMessage,
  WorktreeDto,
} from '@monorepo/server/src/messages'

// `failed`: the server closed with a `CloseCode`; the store stays closed.
export type ConnectionStatus = 'connecting' | 'open' | 'closed' | 'failed'

// Why the server ended the connection for good (`status: 'failed'`), and
// what `ready` rejects with if that happens before the first snapshot.
export class ProjectStoreError extends Error {
  code: CloseCodeValue

  constructor(code: CloseCodeValue, reason: string) {
    super(reason === '' ? `Connection closed (${String(code)})` : reason)
    this.code = code
  }

  get isNotFound() {
    return this.code === CloseCode.projectNotFound
  }
}

// Immutable: every change makes a new object, so the reference changes only
// when the state does (as `useSyncExternalStore` requires).
export type ProjectState = {
  // `undefined` until the first snapshot
  readonly project: ProjectDto | undefined
  readonly worktrees: readonly WorktreeDto[]
  // One copy per task that's on a branch of the project's `origin` remote,
  // as of the last fetch (the server has picked it among the remote's
  // copies); empty with no `origin`
  readonly remoteTasks: readonly RemoteTaskDto[]
  // Where the server's fetching of the project's `origin` remote stands,
  // live; `null` with no `origin` (and until the first snapshot)
  readonly fetch: FetchStateDto | null
  readonly status: ConnectionStatus
  // Set with `status: 'failed'`
  readonly error: ProjectStoreError | undefined
}

export type ProjectStore = {
  getState: () => ProjectState
  subscribe: (listener: () => void) => () => void
  // Resolves with the project once the first snapshot has arrived (and stays
  // resolved across reconnects), so route loaders can wait for data. Rejects
  // with a `ProjectStoreError` if the server ends the connection for good
  // before that.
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
    case 'worktree.changed':
      return worktrees.map((w) =>
        w.path === message.worktreePath ? { ...w, branch: message.branch } : w
      )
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
    case 'fetch.changed':
    case 'remote.changed':
      return worktrees
  }
}

// Keeps a live copy of one project over one websocket, reconnecting
// whenever the connection drops (but not after a `CloseCode`). Every (re)connect starts with a fresh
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
    remoteTasks: [],
    fetch: null,
    status: 'connecting',
    error: undefined,
  }
  let resolveReady: (project: ProjectDto) => void = () => undefined
  let rejectReady: (error: ProjectStoreError) => void = () => undefined
  const ready = new Promise<ProjectDto>((resolve, reject) => {
    resolveReady = resolve
    rejectReady = reject
  })
  // Handled: a store nobody awaits mustn't log an unhandled rejection.
  ready.catch(() => undefined)
  const listeners = new Set<() => void>()
  let socket: WebSocket | undefined
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined
  let closed = false

  const setState = (next: Partial<ProjectState>) => {
    const merged = { ...state, ...next }
    if (
      merged.project === state.project &&
      merged.worktrees === state.worktrees &&
      merged.remoteTasks === state.remoteTasks &&
      merged.fetch === state.fetch &&
      merged.status === state.status &&
      merged.error === state.error
    ) {
      return
    }
    state = merged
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
        setState({
          project: message.project,
          worktrees: message.worktrees,
          remoteTasks: message.remoteTasks,
          fetch: message.fetch,
        })
        resolveReady(message.project)
      } else if (message.type === 'fetch.changed') {
        setState({ fetch: message.fetch })
      } else if (message.type === 'remote.changed') {
        setState({ remoteTasks: message.remoteTasks })
      } else {
        setState({ worktrees: applyMessage(state.worktrees, message) })
      }
    }
    current.onclose = (event: CloseEvent) => {
      if (closed) return
      if (isFinalCloseCode(event.code)) {
        closed = true
        const error = new ProjectStoreError(event.code, event.reason)
        setState({ status: 'failed', error })
        rejectReady(error)
        return
      }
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
function serverWsUrl(projectId: string): string {
  const protocol = location.protocol === 'https:' ? 'wss' : 'ws'
  return `${protocol}://${location.host}/ws?project=${encodeURIComponent(projectId)}`
}

// The page's stores, one per project id. Each one's socket makes the server
// watch that project, so a store lives only while its project's route is
// shown: the route's loader `get`s it, and its lifecycle hooks release the
// others (`router.ts`).
export type ProjectStores = {
  // The store for `id`, created (and connected) if there's none yet
  get: (id: string) => ProjectStore
  // Closes `id`'s store and forgets it; the next `get` makes a new one
  release: (id: string) => void
  // `release` for every store but `id`'s
  releaseAllExcept: (id: string) => void
  // `release` for every store
  releaseAll: () => void
}

export function createProjectStores(
  createStore: (id: string) => ProjectStore = (id) =>
    createProjectStore({ url: serverWsUrl(id) })
): ProjectStores {
  const stores = new Map<string, ProjectStore>()
  const release = (id: string) => {
    stores.get(id)?.close()
    stores.delete(id)
  }
  return {
    get: (id) => {
      let store = stores.get(id)
      if (store === undefined) {
        store = createStore(id)
        stores.set(id, store)
      }
      return store
    },
    release,
    releaseAllExcept: (id) => {
      for (const other of [...stores.keys()]) if (other !== id) release(other)
    },
    releaseAll: () => {
      for (const id of [...stores.keys()]) release(id)
    },
  }
}

// When Vite hot-replaces this module, the new copy makes its own stores, so
// it closes the old copy's, which it finds in `hot.data` (kept per module
// across updates). `hot.dispose` won't do: Vite runs it only for the module
// that accepts the update (a component importing this one), not here.
type HotData = { projectStores?: ProjectStores }
const hotData = import.meta.hot?.data as HotData | undefined
hotData?.projectStores?.releaseAll()

// The page's one registry. The router gets it once, as context
// (`router.ts`); loaders and `onLeave` take it from there.
export const projectStores = createProjectStores()
if (hotData) hotData.projectStores = projectStores
