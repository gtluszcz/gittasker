import type { FetchStateDto } from '@monorepo/server/src/messages'

// How long after a fetch ends the next one starts
export const FETCH_INTERVAL_MS = 60_000

export type FetchSchedule = {
  getState: () => FetchStateDto
  // Fetches at once, which also restarts the wait for the next scheduled
  // fetch (it starts `intervalMs` after this one ends). A no-op while a
  // fetch is running (there's one at a time) and after `stop`.
  fetchNow: () => void
  // Ends the schedule for good: no further fetch starts, a running one is
  // told to stop through its signal, and `onChange` is never called again.
  stop: () => void
}

export type FetchScheduleOptions = {
  // One fetch: resolves when it succeeded, rejects with an `Error` whose
  // message says why it didn't. It must give up when `signal` aborts.
  fetch: (signal: AbortSignal) => Promise<void>
  // Called with the new state on every change (a fetch starting or ending)
  onChange: (state: FetchStateDto) => void
  intervalMs?: number
  now?: () => Date
}

// Keeps one remote fetched: the first fetch starts at once, and each next
// one `intervalMs` after the previous one ended, whether it succeeded or
// not, until `stop`. Never two at a time. It knows nothing of git: `fetch`
// does the work, so the timing is tested with a fake one.
export function createFetchSchedule({
  fetch,
  onChange,
  intervalMs = FETCH_INTERVAL_MS,
  now = () => new Date(),
}: FetchScheduleOptions): FetchSchedule {
  let state: FetchStateDto = {
    running: false,
    lastSuccessAt: null,
    error: null,
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopped = false
  const abort = new AbortController()

  const setState = (next: FetchStateDto) => {
    state = next
    onChange(state)
  }

  const run = () => {
    clearTimeout(timer)
    timer = undefined
    // The last failure's reason stays until this fetch ends, for a page
    // that connects meanwhile
    setState({ ...state, running: true })
    const end = (error: string | null) => {
      if (stopped) return
      setState({
        running: false,
        lastSuccessAt:
          error === null ? now().toISOString() : state.lastSuccessAt,
        error,
      })
      timer = setTimeout(run, intervalMs)
    }
    // `fetch` may also throw instead of rejecting
    new Promise<void>((resolve) => {
      resolve(fetch(abort.signal))
    }).then(
      () => {
        end(null)
      },
      (error: unknown) => {
        end(error instanceof Error ? error.message : String(error))
      }
    )
  }

  run()

  return {
    getState: () => state,
    fetchNow: () => {
      if (stopped || state.running) return
      run()
    },
    stop: () => {
      if (stopped) return
      stopped = true
      clearTimeout(timer)
      abort.abort()
    },
  }
}
