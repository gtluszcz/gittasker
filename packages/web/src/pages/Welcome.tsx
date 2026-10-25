import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { ProjectRecordDto } from '@monorepo/server/src/api'
import {
  addProject,
  projectName,
  projectsQuery,
  removeProject,
} from '@monorepo/web/src/projectsQuery'

// `/`: the stored projects as one inset grouped list (as in iOS), each row
// opening its dashboard, with "Add project" and a remove button per row.
// REST only: this page opens no websocket, so it makes the server watch
// nothing.
export function Welcome() {
  const queryClient = useQueryClient()
  const projects = useQuery(projectsQuery)
  const add = useMutation({
    mutationFn: addProject,
    onSuccess: () => queryClient.invalidateQueries(projectsQuery),
  })
  const remove = useMutation({
    mutationFn: (project: ProjectRecordDto) => removeProject(project.id),
    onSettled: () => queryClient.invalidateQueries(projectsQuery),
  })

  // Asks the host for a folder (`window.native.pickFolder`) and stores it.
  // Cancelling does nothing.
  const onAdd = async () => {
    const path = await window.native.pickFolder()
    if (path === null) return
    add.mutate(path)
  }

  const onRemove = (project: ProjectRecordDto) => {
    const confirmed = window.confirm(
      `Remove “${projectName(project)}” from the list?\n\n` +
        `Only gittasker’s list changes: nothing on disk is touched, and you ` +
        `can add the project again later.`
    )
    if (confirmed) remove.mutate(project)
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-16">
      <h1 className="mb-6 px-4 text-3xl font-bold tracking-tight">gittasker</h1>
      <h2 className="mb-1.5 px-4 text-[13px] tracking-wide text-label-secondary uppercase">
        Projects
      </h2>
      <ul className="overflow-hidden rounded-xl bg-grouped-secondary">
        {projects.isPending ? (
          <MessageRow>Loading…</MessageRow>
        ) : projects.isError ? (
          <MessageRow error>
            Can&apos;t load the projects: {projects.error.message}
          </MessageRow>
        ) : projects.data.length === 0 ? (
          <MessageRow>
            No projects yet. Add one by choosing a folder in a git repository.
          </MessageRow>
        ) : (
          projects.data.map((project) => (
            <ProjectRow
              key={project.id}
              project={project}
              removing={remove.isPending && remove.variables.id === project.id}
              onRemove={() => {
                onRemove(project)
              }}
            />
          ))
        )}
        <li className="pl-4 hover:bg-fill-tertiary">
          <button
            type="button"
            onClick={() => void onAdd()}
            disabled={add.isPending}
            className="w-full border-t border-separator py-3 pr-4 text-left text-[17px] text-system-blue disabled:opacity-50"
          >
            {add.isPending ? 'Adding…' : 'Add project…'}
          </button>
        </li>
      </ul>
      {/* The server's error (e.g. not a git repo), as the list's footer */}
      {add.isError && <ErrorFooter>{add.error.message}</ErrorFooter>}
      {remove.isError && (
        <ErrorFooter>
          Can&apos;t remove {projectName(remove.variables)}:{' '}
          {remove.error.message}
        </ErrorFooter>
      )}
    </main>
  )
}

// One project: the row opens its dashboard; the trailing button removes it
// from the list (and doesn't open it: it's a sibling of the link).
function ProjectRow({
  project,
  removing,
  onRemove,
}: {
  project: ProjectRecordDto
  removing: boolean
  onRemove: () => void
}) {
  return (
    <li className="flex items-center pl-4 not-first:*:border-t has-[a:hover]:bg-fill-tertiary">
      <Link
        to="/projects/$projectId"
        params={{ projectId: project.id }}
        className="min-w-0 flex-1 border-separator py-2.5 pr-3"
      >
        <span className="block truncate text-[17px] text-label">
          {projectName(project)}
        </span>
        <span
          className="block truncate text-[13px] text-label-secondary"
          title={project.path}
        >
          {project.path}
        </span>
      </Link>
      <div className="flex items-center self-stretch border-separator pr-4">
        <button
          type="button"
          onClick={onRemove}
          disabled={removing}
          aria-label={`Remove ${projectName(project)} from the list`}
          title="Remove from the list (nothing on disk changes)"
          className="rounded-md px-2 py-1 text-[15px] text-system-red hover:bg-fill-tertiary disabled:opacity-50"
        >
          {removing ? 'Removing…' : 'Remove'}
        </button>
      </div>
    </li>
  )
}

function MessageRow({
  children,
  error = false,
}: {
  children: ReactNode
  error?: boolean
}) {
  return (
    <li
      className={`px-4 py-3 text-[15px] ${error ? 'text-system-red' : 'text-label-secondary'}`}
    >
      {children}
    </li>
  )
}

// A failed request, under the list as its footer
function ErrorFooter({ children }: { children: ReactNode }) {
  return <p className="mt-1.5 px-4 text-[13px] text-system-red">{children}</p>
}
