// The REST API's request and response bodies. Shared with the web package,
// so this file must not import anything Node-specific.

// A stored project, as `/api/projects` returns it. `id` is the same as the
// watched project's `ProjectDto.id` for the same repo.
export type ProjectRecordDto = {
  id: string
  // The folder the project was added with: any worktree or subfolder of
  // the repo.
  path: string
}

// `POST /api/projects`
export type AddProjectRequestDto = {
  // An absolute path inside a git repo
  path: string
}

// The body of every error response (4xx and 5xx).
export type ApiErrorDto = {
  error: string
}
