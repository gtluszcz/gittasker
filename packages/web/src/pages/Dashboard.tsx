import { Link, useLoaderData } from '@tanstack/react-router'
import { useSyncExternalStore } from 'react'
import {
  PaneScreenProvider,
  ProfilePaneScreen,
} from '@monorepo/web/src/components/PaneScreenProvider'
import {
  FetchButton,
  FetchNote,
} from '@monorepo/web/src/components/FetchControl'
import { ProfileSwitcher } from '@monorepo/web/src/components/ProfileSwitcher'
import { TopBarContent } from '@monorepo/web/src/components/TopBarContent'
import { ProjectNotFound } from '@monorepo/web/src/pages/NotFound'
import { useSetupStore } from '@monorepo/web/src/paneScreen'
import type { ConnectionStatus } from '@monorepo/web/src/projectStore'
import { useProject } from '@monorepo/web/src/useProject'

const connectionLabel: Record<ConnectionStatus, string> = {
  connecting: 'Connecting…',
  open: 'Connected',
  closed: 'Disconnected, retrying…',
  failed: 'Disconnected',
}

const connectionDot: Record<ConnectionStatus, string> = {
  connecting: 'bg-system-orange',
  open: 'bg-system-green',
  closed: 'bg-system-orange',
  failed: 'bg-system-red',
}

// `/projects/$projectId`. The route's loader has waited for the first
// snapshot and read the project's dashboard setup, which this page holds
// (keyed by project: each has its own, and another project starts from its
// own).
export function Dashboard() {
  const { projectId, setup } = useLoaderData({ from: '/projects/$projectId' })
  return (
    <PaneScreenProvider key={projectId} projectId={projectId} setup={setup}>
      <ProjectPage />
    </PaneScreenProvider>
  )
}

// From here on the store's live state is shown. The way back,
// the project's name and the connection sit on the left of the slim top
// bar (`TopBarContent`), the Fetch button (its note before it) and the
// profile switcher next to the theme picker;
// under it, the current profile's screen of panes fills the rest of the
// window edge to edge (the user's request), each pane with its own view
// (the board) and scrolling its own content.
function ProjectPage() {
  const { project, fetch, status, error } = useProject()

  // After a reconnect, the server may no longer know the project
  if (error?.isNotFound) return <ProjectNotFound />
  if (project === undefined) return null

  return (
    <main className="flex h-full flex-col">
      <TopBarContent side="start">
        <Link
          to="/"
          className="shrink-0 text-[13px] text-system-blue hover:opacity-70"
        >
          ‹ Projects
        </Link>
        <h1 className="truncate text-[13px] font-semibold">{project.name}</h1>
        <span className="flex shrink-0 items-center gap-1.5 text-xs text-label-secondary">
          <span className={`size-2 rounded-full ${connectionDot[status]}`} />
          {connectionLabel[status]}
        </span>
        {/* Only a project with an `origin` remote is fetched. The note
            is the last thing on the bar's left side, pushed to its end,
            next to the Fetch button: it takes the room that's left over,
            so it gives way before anything else in the bar. */}
        {fetch !== null && <FetchNote fetch={fetch} />}
      </TopBarContent>
      <TopBarContent side="end">
        {fetch !== null && (
          <FetchButton
            projectId={project.id}
            fetch={fetch}
            connected={status === 'open'}
          />
        )}
        <ProfileSwitcher />
      </TopBarContent>
      {error !== undefined && (
        <p className="shrink-0 border-b border-separator px-3 py-1 text-xs text-system-red">
          {error.message}
        </p>
      )}
      <SaveProblem />
      <ProfilePaneScreen />
    </main>
  )
}

// Why the dashboard isn't being saved, if it isn't: a line under the top bar
// like the connection's error, for as long as it lasts
function SaveProblem() {
  const store = useSetupStore()
  const { problem } = useSyncExternalStore(store.subscribe, store.getProfiles)
  if (problem === undefined) return null
  return (
    <p
      role="alert"
      className="shrink-0 border-b border-separator px-3 py-1 text-xs wrap-anywhere text-system-red"
    >
      Changes aren’t being saved: {problem}.
    </p>
  )
}
