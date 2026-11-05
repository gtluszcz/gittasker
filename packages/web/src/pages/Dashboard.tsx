import { Link } from '@tanstack/react-router'
import { PaneScreen } from '@monorepo/web/src/components/PaneScreen'
import { ProjectNotFound } from '@monorepo/web/src/pages/NotFound'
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
// snapshot; from here on the store's live state is shown. The page is one
// window tall: the project's header, once, then the screen of panes
// (`PaneScreen`), each pane with its own view (the board) and scrolling
// its own content.
export function Dashboard() {
  const { project, status, error } = useProject()

  // After a reconnect, the server may no longer know the project
  if (error?.isNotFound) return <ProjectNotFound />
  if (project === undefined) return null

  return (
    <main className="flex h-dvh flex-col px-6 pt-5 pb-6">
      <Link
        to="/"
        className="self-start text-[15px] text-system-blue hover:opacity-70"
      >
        ‹ Projects
      </Link>
      {/* The status sits right after the name, not on the right: the theme
          picker (`Root`) is fixed in the top right corner */}
      <header className="mt-1 mb-4 flex items-baseline gap-4">
        <h1 className="truncate text-3xl font-bold tracking-tight">
          {project.name}
        </h1>
        <span className="flex shrink-0 items-center gap-1.5 text-[13px] text-label-secondary">
          <span className={`size-2 rounded-full ${connectionDot[status]}`} />
          {connectionLabel[status]}
        </span>
      </header>
      {error !== undefined && (
        <p className="mb-4 text-[13px] text-system-red">{error.message}</p>
      )}

      <PaneScreen />
    </main>
  )
}
