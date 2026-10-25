import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  addProject,
  projectName,
  projectsQuery,
} from '@monorepo/web/src/projectsQuery'

// `/`: the stored projects, each linking to its dashboard, and "Add project".
// REST only: this page opens no websocket, so it makes the server watch
// nothing.
export function Welcome() {
  const projects = useQuery(projectsQuery)

  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="mb-6 text-2xl font-bold">gittasker</h1>
      <AddProject />
      {projects.isPending ? (
        <p className="text-gray-500">Loading…</p>
      ) : projects.isError ? (
        <p className="text-red-600">
          Can&apos;t load the projects: {projects.error.message}
        </p>
      ) : projects.data.length === 0 ? (
        <p className="text-gray-500">
          No projects yet. Add one by choosing a folder in a git repository.
        </p>
      ) : (
        <ul className="space-y-2">
          {projects.data.map((project) => (
            <li key={project.id}>
              <Link
                to="/projects/$projectId"
                params={{ projectId: project.id }}
                className="block rounded border border-gray-200 px-4 py-3 hover:bg-gray-50"
              >
                <span className="font-medium text-blue-700">
                  {projectName(project)}
                </span>
                <span className="block font-mono text-xs text-gray-500">
                  {project.path}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}

// Asks the host for a folder (`window.native.pickFolder`) and stores it.
// Cancelling does nothing; the server's error (e.g. not a git repo) is shown
// next to the button.
function AddProject() {
  const queryClient = useQueryClient()
  const add = useMutation({
    mutationFn: addProject,
    onSuccess: () => queryClient.invalidateQueries(projectsQuery),
  })

  const onClick = async () => {
    const path = await window.native.pickFolder()
    if (path === null) return
    add.mutate(path)
  }

  return (
    <div className="mb-6 flex items-center gap-4">
      <button
        type="button"
        onClick={() => void onClick()}
        disabled={add.isPending}
        className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {add.isPending ? 'Adding…' : 'Add project'}
      </button>
      {add.isError && (
        <p className="text-sm text-red-600">{add.error.message}</p>
      )}
    </div>
  )
}
