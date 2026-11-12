import { useMutation } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import type { FetchStateDto } from '@monorepo/server/src/messages'
import { ArrowClockwise } from '@monorepo/web/src/components/icons/ArrowClockwise'
import { CONTROL_ICON, CONTROL_SQUARE } from '@monorepo/web/src/controls'
import { fetchNote, msUntilAgoChanges } from '@monorepo/web/src/fetchNote'
import { fetchProject } from '@monorepo/web/src/projectsQuery'

// The project page's fetch controls in the top bar: a note saying how long
// ago the project's `origin` remote was last fetched and, right after it,
// the Fetch button, which fetches it now, before the profile switcher. The
// server does the fetching (every 60 seconds while the project is open),
// and `fetch` is its live state, the same in every window on the project.

// The note. It goes at the end of the bar's left side, where it takes
// only the room nothing else needs and keeps to the right, by the button:
// in a narrow window it's cut short, then gone, before the project's name
// or anything at the bar's right end gives way.
export function FetchNote({ fetch }: { fetch: FetchStateDto }) {
  const now = useNow(fetch)
  const note = fetchNote(fetch, now)
  return (
    <span
      title={note.title}
      role="status"
      className={`min-w-0 flex-1 basis-0 truncate text-right text-xs ${
        note.alarm ? 'text-system-red' : 'text-label-secondary'
      }`}
    >
      {note.text}
    </span>
  )
}

// The button: an icon-only control of the bar's one size. While a fetch
// runs, started by the server's timer or by any window's button, its arrow
// turns and it's disabled. `connected`: the page has its connection, so
// the state is current and a click can be answered.
export function FetchButton({
  projectId,
  fetch,
  connected,
}: {
  projectId: string
  fetch: FetchStateDto
  connected: boolean
}) {
  const request = useMutation({
    mutationFn: () => fetchProject(projectId),
    onError: (error) => {
      console.error('Couldn’t start a fetch:', error)
    },
  })
  return (
    <button
      type="button"
      aria-label={fetch.running ? 'Fetching…' : 'Fetch'}
      title={fetch.running ? 'Fetching…' : 'Fetch the origin remote now'}
      disabled={fetch.running || !connected || request.isPending}
      onClick={() => {
        request.mutate()
      }}
      className={`flex ${CONTROL_SQUARE} shrink-0 items-center justify-center rounded-md bg-fill text-label hover:bg-fill/70 focus-visible:outline-2 focus-visible:outline-system-blue disabled:text-label-tertiary disabled:hover:bg-fill`}
    >
      <ArrowClockwise
        className={`${CONTROL_ICON} ${fetch.running ? 'motion-safe:animate-spin' : ''}`}
      />
    </button>
  )
}

// The current time, for the note: read again exactly when "… ago" would
// next say something else, so the note keeps itself current without a
// timer that ticks all the time. Between those it may be behind, which
// changes nothing: a fetch that ended after it is "just now" either way.
function useNow(fetch: FetchStateDto): number {
  const [now, setNow] = useState(() => Date.now())
  const { lastSuccessAt, running, error } = fetch
  useEffect(() => {
    if (lastSuccessAt === null || running || error !== null) return
    const ended = Date.parse(lastSuccessAt)
    let timer: ReturnType<typeof setTimeout>
    const schedule = () => {
      timer = setTimeout(
        () => {
          setNow(Date.now())
          schedule()
        },
        // A little late rather than early, so the text has changed by then
        msUntilAgoChanges(Date.now() - ended) + 50
      )
    }
    schedule()
    return () => {
      clearTimeout(timer)
    }
  }, [lastSuccessAt, running, error])
  return now
}
