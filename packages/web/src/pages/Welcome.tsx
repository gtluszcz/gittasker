import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { ProjectRecordDto } from '@monorepo/server/src/api'

type Projects =
  | { state: 'loading' }
  | { state: 'loaded'; projects: ProjectRecordDto[] }
  | { state: 'failed'; error: string }

// `/`: the stored projects, each linking to its dashboard. REST only: this
// page opens no websocket, so it makes the server watch nothing.
export function Welcome() {
  const [projects, setProjects] = useState<Projects>({ state: 'loading' })

  useEffect(() => {
    let cancelled = false
    fetch('/api/projects')
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${String(response.status)}`)
        return (await response.json()) as ProjectRecordDto[]
      })
      .then(
        (list) => {
          if (!cancelled) setProjects({ state: 'loaded', projects: list })
        },
        (error: unknown) => {
          if (!cancelled) setProjects({ state: 'failed', error: String(error) })
        }
      )
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="mb-6 text-2xl font-bold">gittasker</h1>
      {projects.state === 'loading' ? (
        <p className="text-gray-500">Loading…</p>
      ) : projects.state === 'failed' ? (
        <p className="text-red-600">
          Can&apos;t load the projects: {projects.error}
        </p>
      ) : projects.projects.length === 0 ? (
        <p className="text-gray-500">No projects yet.</p>
      ) : (
        <ul className="space-y-2">
          {projects.projects.map((project) => (
            <li key={project.id}>
              <Link
                to="/projects/$projectId"
                params={{ projectId: project.id }}
                className="font-mono text-sm text-blue-700 underline"
              >
                {project.path}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
