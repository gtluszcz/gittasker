import { Link } from '@tanstack/react-router'
import { useProject } from '@monorepo/web/src/useProject'

// `/`: names the app and links to the server's project. The list of projects
// (recent ones, later) goes here.
export function Welcome() {
  const { project } = useProject()

  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="mb-6 text-2xl font-bold">gittasker</h1>
      {project === undefined ? (
        <p className="text-gray-500">Connecting…</p>
      ) : (
        <Link
          to="/projects/$projectId"
          params={{ projectId: project.id }}
          className="text-blue-700 underline"
        >
          Open {project.name}
        </Link>
      )}
    </main>
  )
}
