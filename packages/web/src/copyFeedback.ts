// What a copy button shows: its own content (`idle`), or for a moment
// after a click whether the copy worked
export type CopyState = 'idle' | 'copied' | 'failed'

// How long a copy's outcome is shown before the button is back to `idle`
export const COPY_FEEDBACK_MS = 1500

export type CopyFeedback = {
  // Runs `copy` and reports how it went through `onChange` (`copied`, or
  // `failed` when it rejects), then `idle` once `duration` has passed. A
  // new copy takes over from one still running or shown: only the latest
  // one is reported, and its time starts again.
  run: (copy: () => Promise<void>) => Promise<void>
  // Stops for good: nothing more is reported (a copy still running is
  // ignored when it ends)
  dispose: () => void
}

// The feedback of one copy button, outside React so it can be tested
// (`useCopy` in the `CopyId` component wraps it)
export function createCopyFeedback(
  onChange: (state: CopyState) => void,
  duration: number = COPY_FEEDBACK_MS
): CopyFeedback {
  let timer: ReturnType<typeof setTimeout> | undefined
  let latest = 0
  let disposed = false
  return {
    run: async (copy) => {
      latest += 1
      const attempt = latest
      let state: CopyState
      try {
        await copy()
        state = 'copied'
      } catch {
        state = 'failed'
      }
      if (disposed || attempt !== latest) return
      clearTimeout(timer)
      onChange(state)
      timer = setTimeout(() => {
        onChange('idle')
      }, duration)
    },
    dispose: () => {
      disposed = true
      clearTimeout(timer)
    },
  }
}
