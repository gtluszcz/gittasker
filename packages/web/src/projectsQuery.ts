import { QueryClient, queryOptions } from '@tanstack/react-query'
import type {
  AddProjectRequestDto,
  ApiErrorDto,
  ProjectRecordDto,
} from '@monorepo/server/src/api'

// The stored projects (`/api/projects`, REST). One `QueryClient` per page,
// like the router, which gets it as context. Loaders and components use the
// same `projectsQuery`, so a fetch is never duplicated.
export const queryClient = new QueryClient()

// A failed API request. `message` is the server's `ApiErrorDto.error` when
// it sent one.
export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export const projectsQuery = queryOptions({
  queryKey: ['projects'],
  queryFn: () => request<ProjectRecordDto[]>('/api/projects'),
})

// `POST /api/projects`: resolves with the stored project (the existing one
// if its repo is already there).
export function addProject(path: string): Promise<ProjectRecordDto> {
  const body: AddProjectRequestDto = { path }
  return request<ProjectRecordDto>('/api/projects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

// What to show for a project: the API has no name, so the path's last
// segment.
export function projectName(project: ProjectRecordDto): string {
  return folderName(project.path)
}

// A path's last segment (the path itself if it has none)
export function folderName(path: string): string {
  const segments = path.split(/[\\/]/).filter((s) => s !== '')
  return segments[segments.length - 1] ?? path
}

// `DELETE /api/projects/:id`: removes the project from the stored list,
// and its saved dashboard setup from this host. Nothing else on disk
// changes. The project is gone either way, so a setup that can't be removed
// is only logged.
export async function removeProject(id: string): Promise<void> {
  await send(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' })
  await window.native.writeDashboard(id, null).catch((error: unknown) => {
    console.error('Couldn’t remove the dashboard setup:', error)
  })
}

// `POST /api/projects/:id/fetch`: tells the server to fetch the project's
// `origin` remote now. Resolves once the fetch has started; how it goes is
// in the project's live state (`ProjectState.fetch`).
export async function fetchProject(id: string): Promise<void> {
  await send(`/api/projects/${encodeURIComponent(id)}/fetch`, {
    method: 'POST',
  })
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await send(url, init)
  return (await response.json()) as T
}

// `fetch` that throws an `ApiError` unless the response is a success
async function send(url: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, init)
  if (!response.ok) {
    let message = `HTTP ${String(response.status)}`
    try {
      const error = (await response.json()) as Partial<ApiErrorDto>
      if (typeof error.error === 'string') message = error.error
    } catch {
      // Not JSON: keep the status
    }
    throw new ApiError(response.status, message)
  }
  return response
}
