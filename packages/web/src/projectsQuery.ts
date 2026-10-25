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
  const segments = project.path.split(/[\\/]/).filter((s) => s !== '')
  return segments[segments.length - 1] ?? project.path
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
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
  return (await response.json()) as T
}
