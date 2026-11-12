import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFetchSchedule } from '@monorepo/server/src/fetchSchedule'
import type { FetchStateDto } from '@monorepo/server/src/messages'

// A schedule whose fetches the test ends by hand
function setup() {
  const fetches: {
    signal: AbortSignal
    succeed: () => void
    fail: (reason: string) => void
  }[] = []
  const changes: FetchStateDto[] = []
  const schedule = createFetchSchedule({
    fetch: (signal) =>
      new Promise<void>((resolve, reject) => {
        fetches.push({
          signal,
          succeed: resolve,
          fail: (reason) => {
            reject(new Error(reason))
          },
        })
      }),
    onChange: (state) => changes.push(state),
    intervalMs: 60_000,
  })
  // Ends the latest fetch and lets the schedule see it
  const end = async (reason?: string) => {
    const fetch = fetches[fetches.length - 1]
    if (fetch === undefined) throw new Error('No fetch started')
    if (reason === undefined) fetch.succeed()
    else fetch.fail(reason)
    await vi.advanceTimersByTimeAsync(0)
  }
  return { schedule, fetches, changes, end }
}

describe('createFetchSchedule', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-12T10:00:00.000Z'))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('starts the first fetch at once', () => {
    const { schedule, fetches, changes } = setup()
    expect(fetches).toHaveLength(1)
    expect(schedule.getState()).toEqual({
      running: true,
      lastSuccessAt: null,
      error: null,
    })
    expect(changes).toEqual([schedule.getState()])
  })

  it('records when a successful fetch ended', async () => {
    const { schedule, changes, end } = setup()
    await vi.advanceTimersByTimeAsync(1500)
    await end()
    expect(schedule.getState()).toEqual({
      running: false,
      lastSuccessAt: '2026-11-12T10:00:01.500Z',
      error: null,
    })
    expect(changes).toHaveLength(2)
  })

  it('fetches again 60 seconds after a fetch ends, not after it starts', async () => {
    const { fetches, end } = setup()
    await vi.advanceTimersByTimeAsync(20_000)
    await end()
    await vi.advanceTimersByTimeAsync(59_999)
    expect(fetches).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(fetches).toHaveLength(2)
    await end()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(fetches).toHaveLength(3)
  })

  it('keeps the last success and the reason after a failed fetch, and tries again on schedule', async () => {
    const { schedule, fetches, end } = setup()
    await end()
    await vi.advanceTimersByTimeAsync(60_000)
    await end('Could not resolve host')
    expect(schedule.getState()).toEqual({
      running: false,
      lastSuccessAt: '2026-11-12T10:00:00.000Z',
      error: 'Could not resolve host',
    })

    await vi.advanceTimersByTimeAsync(60_000)
    expect(fetches).toHaveLength(3)
    // Still the reason while the next fetch runs
    expect(schedule.getState()).toEqual({
      running: true,
      lastSuccessAt: '2026-11-12T10:00:00.000Z',
      error: 'Could not resolve host',
    })
    await end()
    expect(schedule.getState()).toEqual({
      running: false,
      lastSuccessAt: '2026-11-12T10:02:00.000Z',
      error: null,
    })
  })

  it('has no last success after a first fetch that failed', async () => {
    const { schedule, end } = setup()
    await end('No access')
    expect(schedule.getState()).toEqual({
      running: false,
      lastSuccessAt: null,
      error: 'No access',
    })
  })

  it('counts a fetch that throws as failed', async () => {
    const schedule = createFetchSchedule({
      fetch: () => {
        throw new Error('Broken')
      },
      onChange: () => undefined,
    })
    await vi.advanceTimersByTimeAsync(0)
    expect(schedule.getState().error).toBe('Broken')
    schedule.stop()
  })

  it('fetches at once on fetchNow and restarts the 60 seconds', async () => {
    const { schedule, fetches, end } = setup()
    await end()
    await vi.advanceTimersByTimeAsync(45_000)
    schedule.fetchNow()
    expect(fetches).toHaveLength(2)
    expect(schedule.getState().running).toBe(true)
    await end()
    // The fetch that was due 60 seconds after the first never starts
    await vi.advanceTimersByTimeAsync(59_999)
    expect(fetches).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(1)
    expect(fetches).toHaveLength(3)
  })

  it('runs one fetch at a time', async () => {
    const { schedule, fetches, changes, end } = setup()
    schedule.fetchNow()
    schedule.fetchNow()
    expect(fetches).toHaveLength(1)
    expect(changes).toHaveLength(1)
    await end()
    await vi.advanceTimersByTimeAsync(60_000)
    schedule.fetchNow()
    expect(fetches).toHaveLength(2)
  })

  it('stops a fetch in progress and starts no other', async () => {
    const { schedule, fetches, changes, end } = setup()
    schedule.stop()
    expect(fetches[0]?.signal.aborted).toBe(true)
    await end('Stopped')
    schedule.fetchNow()
    await vi.advanceTimersByTimeAsync(600_000)
    expect(fetches).toHaveLength(1)
    // Nothing is reported after the stop
    expect(changes).toHaveLength(1)
  })

  it('starts no fetch after a stop between fetches', async () => {
    const { schedule, fetches, end } = setup()
    await end()
    schedule.stop()
    await vi.advanceTimersByTimeAsync(600_000)
    expect(fetches).toHaveLength(1)
    expect(fetches[0]?.signal.aborted).toBe(true)
  })
})
