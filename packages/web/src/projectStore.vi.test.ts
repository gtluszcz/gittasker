import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  ServerMessage,
  TaskDto,
  WorktreeDto,
} from '@monorepo/server/src/messages'
import {
  applyMessage,
  createProjectStore,
} from '@monorepo/web/src/projectStore'

// Stands in for the browser's WebSocket: tests fire its events by hand
class FakeSocket {
  onopen: (() => void) | null = null
  onmessage: ((event: MessageEvent<string>) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  closed = false

  close() {
    this.closed = true
  }

  open() {
    this.onopen?.()
  }

  receive(message: ServerMessage) {
    this.onmessage?.({ data: JSON.stringify(message) } as MessageEvent<string>)
  }

  // 1006: closed without a close frame, as when the server goes away
  drop(code = 1006) {
    this.onclose?.({ code, reason: '' } as CloseEvent)
  }
}

function task(id: string, title = id): TaskDto {
  return {
    id,
    path: `tasks/${id}.md`,
    content: {
      ok: true,
      value: {
        title,
        version: 8,
        status: 'to_do',
        updatedAt: '2026-10-25T09:59:31.862Z',
        summary: '',
        areas: [],
        related: [],
        pr: null,
        type: 'feature',
        createdAt: '2025-11-20T09:19:47.000Z',
        tags: [],
        blockedBy: [],
        description: '',
      },
    },
  }
}

const project = {
  id: 'abc123',
  name: 'repo',
  githubUrl: null,
  finalBranch: 'main',
}

function worktree(path: string, tasks: TaskDto[] = []): WorktreeDto {
  return { path, branch: 'main', tasks }
}

function setup() {
  const sockets: FakeSocket[] = []
  const store = createProjectStore({
    url: 'ws://test/ws',
    reconnectDelayMs: 1000,
    createSocket: () => {
      const socket = new FakeSocket()
      sockets.push(socket)
      return socket as unknown as WebSocket
    },
  })
  const lastSocket = () => {
    const socket = sockets[sockets.length - 1]
    if (socket === undefined) throw new Error('No socket')
    return socket
  }
  return { store, sockets, lastSocket }
}

describe('applyMessage', () => {
  it('replaces everything with a snapshot', () => {
    const worktrees = [worktree('/a')]
    expect(
      applyMessage([worktree('/old')], {
        type: 'snapshot',
        project,
        worktrees,
        remoteTasks: [],
        fetch: null,
      })
    ).toBe(worktrees)
  })

  it('adds, replaces and removes worktrees', () => {
    const a = worktree('/a')
    const a2 = worktree('/a', [task('t1')])
    let state = applyMessage([], { type: 'worktree.added', worktree: a })
    state = applyMessage(state, { type: 'worktree.added', worktree: a2 })
    expect(state).toEqual([a2])
    state = applyMessage(state, {
      type: 'worktree.removed',
      worktreePath: '/a',
    })
    expect(state).toEqual([])
  })

  it('follows a worktree’s branch, in that worktree only', () => {
    const a = worktree('/a', [task('t1')])
    const b = worktree('/b')
    let state = applyMessage([a, b], {
      type: 'worktree.changed',
      worktreePath: '/a',
      branch: 'tasks/t1',
    })
    expect(state).toEqual([{ ...a, branch: 'tasks/t1' }, b])
    expect(state[1]).toBe(b)
    state = applyMessage(state, {
      type: 'worktree.changed',
      worktreePath: '/a',
      branch: null,
    })
    expect(state[0]).toEqual({ ...a, branch: null })
  })

  it('adds, changes and removes tasks in their worktree only', () => {
    const b = worktree('/b')
    let state = applyMessage([worktree('/a'), b], {
      type: 'task.added',
      worktreePath: '/a',
      task: task('t1', 'First'),
    })
    state = applyMessage(state, {
      type: 'task.changed',
      worktreePath: '/a',
      task: task('t1', 'Renamed'),
    })
    expect(state).toEqual([worktree('/a', [task('t1', 'Renamed')]), b])
    expect(state[1]).toBe(b)
    state = applyMessage(state, {
      type: 'task.removed',
      worktreePath: '/a',
      taskId: 't1',
    })
    expect(state).toEqual([worktree('/a'), b])
  })
})

describe('createProjectStore', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('connects once on creation and tracks the status', () => {
    const { store, sockets, lastSocket } = setup()
    expect(sockets).toHaveLength(1)
    expect(store.getState()).toEqual({
      worktrees: [],
      remoteTasks: [],
      fetch: null,
      status: 'connecting',
    })
    lastSocket().open()
    expect(store.getState().status).toBe('open')
  })

  it('applies messages and notifies subscribers', () => {
    const { store, lastSocket } = setup()
    const listener = vi.fn()
    store.subscribe(listener)
    lastSocket().open()
    const worktrees = [worktree('/a')]
    lastSocket().receive({
      type: 'snapshot',
      project,
      worktrees,
      remoteTasks: [],
      fetch: null,
    })
    expect(store.getState().worktrees).toEqual(worktrees)
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('follows the fetch state, from the snapshot and from its changes', () => {
    const { store, lastSocket } = setup()
    expect(store.getState().fetch).toBeNull()
    lastSocket().open()
    const running = { running: true, lastSuccessAt: null, error: null }
    lastSocket().receive({
      type: 'snapshot',
      project,
      worktrees: [worktree('/a')],
      remoteTasks: [],
      fetch: running,
    })
    expect(store.getState().fetch).toEqual(running)

    const listener = vi.fn()
    store.subscribe(listener)
    const worktrees = store.getState().worktrees
    const fetched = {
      running: false,
      lastSuccessAt: '2026-11-12T10:00:00.000Z',
      error: null,
    }
    lastSocket().receive({ type: 'fetch.changed', fetch: fetched })
    expect(store.getState().fetch).toEqual(fetched)
    // The worktrees keep their reference, so their selectors don't rerun
    expect(store.getState().worktrees).toBe(worktrees)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('follows the remote’s tasks, from the snapshot and from their changes', () => {
    const { store, lastSocket } = setup()
    expect(store.getState().remoteTasks).toEqual([])
    lastSocket().open()
    const first = [
      { branch: 'origin/main', task: task('a'), onFinalBranch: true },
    ]
    lastSocket().receive({
      type: 'snapshot',
      project,
      worktrees: [worktree('/a')],
      remoteTasks: first,
      fetch: null,
    })
    expect(store.getState().remoteTasks).toEqual(first)

    const listener = vi.fn()
    store.subscribe(listener)
    const worktrees = store.getState().worktrees
    const next = [
      { branch: 'origin/main', task: task('a'), onFinalBranch: true },
      { branch: 'origin/tasks/b', task: task('b'), onFinalBranch: false },
    ]
    lastSocket().receive({ type: 'remote.changed', remoteTasks: next })
    expect(store.getState().remoteTasks).toEqual(next)
    expect(store.getState().worktrees).toBe(worktrees)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('has no fetch state for a project with no origin', () => {
    const { store, lastSocket } = setup()
    lastSocket().open()
    lastSocket().receive({
      type: 'snapshot',
      project,
      worktrees: [],
      remoteTasks: [],
      fetch: { running: true, lastSuccessAt: null, error: null },
    })
    // After a reconnect, the project has lost its remote
    lastSocket().receive({
      type: 'snapshot',
      project,
      worktrees: [],
      remoteTasks: [],
      fetch: null,
    })
    expect(store.getState().fetch).toBeNull()
  })

  it('keeps the state reference until the state changes', () => {
    const { store, lastSocket } = setup()
    const initial = store.getState()
    expect(store.getState()).toBe(initial)
    lastSocket().open()
    const opened = store.getState()
    expect(opened).not.toBe(initial)
    expect(store.getState()).toBe(opened)
  })

  it('does not open or close the socket when subscribers come and go', () => {
    const { store, sockets, lastSocket } = setup()
    const unsubscribe = store.subscribe(vi.fn())
    unsubscribe()
    store.subscribe(vi.fn())
    expect(sockets).toHaveLength(1)
    expect(lastSocket().closed).toBe(false)
  })

  it('stops notifying a listener after it unsubscribes', () => {
    const { store, lastSocket } = setup()
    const listener = vi.fn()
    store.subscribe(listener)()
    lastSocket().open()
    expect(listener).not.toHaveBeenCalled()
  })

  it('reconnects a second after the connection drops', () => {
    const { store, sockets, lastSocket } = setup()
    lastSocket().open()
    lastSocket().drop()
    expect(store.getState().status).toBe('closed')
    vi.advanceTimersByTime(999)
    expect(sockets).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(sockets).toHaveLength(2)
    expect(store.getState().status).toBe('connecting')
    lastSocket().open()
    expect(store.getState().status).toBe('open')
  })

  it('closes the socket and stops reconnecting on close', () => {
    const { store, sockets, lastSocket } = setup()
    lastSocket().drop()
    store.close()
    vi.advanceTimersByTime(5000)
    expect(sockets).toHaveLength(1)
    expect(lastSocket().closed).toBe(true)
  })

  it('does not reconnect when its own close fires onclose', () => {
    const { store, sockets, lastSocket } = setup()
    lastSocket().open()
    store.close()
    lastSocket().drop()
    vi.advanceTimersByTime(5000)
    expect(sockets).toHaveLength(1)
    expect(store.getState().status).toBe('open')
  })
})
