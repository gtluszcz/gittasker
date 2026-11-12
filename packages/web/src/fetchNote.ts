import type { FetchStateDto } from '@monorepo/server/src/messages'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

// The top bar's note next to the Fetch button: what it says, whether it's
// an alarm (drawn in red), and its hover text
export type FetchNote = {
  text: string
  alarm: boolean
  title: string
}

// The note for a project's fetch state at the time `now` (milliseconds):
// "Fetching…" while a fetch runs, "Fetch failed" after one that failed
// (git's reason on hover), otherwise how long ago the last successful one
// ended. The hover text always has the exact time of the last successful
// fetch, if there was one since the project was opened.
export function fetchNote(fetch: FetchStateDto, now: number): FetchNote {
  const last =
    fetch.lastSuccessAt === null
      ? undefined
      : `Last fetched ${formatExactTime(fetch.lastSuccessAt)}`
  if (fetch.running) {
    return {
      text: 'Fetching…',
      alarm: false,
      title: last ?? 'Fetching the origin remote',
    }
  }
  if (fetch.error !== null) {
    return {
      text: 'Fetch failed',
      alarm: true,
      title: `${fetch.error}\n\n${last ?? 'Not fetched since the project was opened'}`,
    }
  }
  if (fetch.lastSuccessAt === null || last === undefined) {
    // Between the project opening and its first fetch starting: not seen
    // in practice, since the first fetch starts at once
    return { text: 'Not fetched yet', alarm: false, title: 'Not fetched yet' }
  }
  return {
    text: `Fetched ${ago(now - Date.parse(fetch.lastSuccessAt))}`,
    alarm: false,
    title: last,
  }
}

// How long ago, for a time `elapsedMs` in the past: "just now" under a
// minute, then whole minutes, hours from 60 minutes and days from 24 hours,
// always rounded down. A time in the future (the clocks of the server and
// the page differ) is "just now".
export function ago(elapsedMs: number): string {
  if (elapsedMs < MINUTE) return 'just now'
  if (elapsedMs < HOUR)
    return `${String(Math.floor(elapsedMs / MINUTE))} min ago`
  if (elapsedMs < DAY) return `${String(Math.floor(elapsedMs / HOUR))} hr ago`
  const days = Math.floor(elapsedMs / DAY)
  return `${String(days)} ${days === 1 ? 'day' : 'days'} ago`
}

// How long until `ago` says something else for a time now `elapsedMs` in
// the past, so the note can be redrawn exactly then: the rest of the
// current minute, hour or day
export function msUntilAgoChanges(elapsedMs: number): number {
  if (elapsedMs < 0) return MINUTE - elapsedMs
  const unit = elapsedMs < HOUR ? MINUTE : elapsedMs < DAY ? HOUR : DAY
  return unit - (elapsedMs % unit)
}

// The date and the time of day with seconds, in the viewer's locale and
// time zone
function formatExactTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'medium',
  })
}
