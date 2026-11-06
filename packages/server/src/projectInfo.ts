import { execFileSync, execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { realpathSync } from 'node:fs'
import { basename, dirname } from 'node:path'
import { githubUrl } from '@monorepo/server/src/githubUrl'
import type { ProjectDto } from '@monorepo/server/src/messages'

// Whether `value` has the form of a project's id (`describeProject`), which
// is all a page can be trusted with where an id becomes a key
export function isProjectId(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{12}$/.test(value)
}

// Identifies the repo at `projectPath` (any worktree or subfolder of it) by
// its git common dir, which all of its worktrees share. The id is the start
// of a hash of that dir's real path: URL-safe, and the same across restarts.
export function describeProject(
  projectPath: string
): Pick<ProjectDto, 'id' | 'name'> {
  const gitCommonDir = realpathSync(
    execSync('git rev-parse --path-format=absolute --git-common-dir', {
      cwd: projectPath,
      // Keep git's stderr ("not a git repository") in the thrown error
      // instead of printing it to the server's console.
      stdio: ['ignore', 'pipe', 'pipe'],
    })
      .toString()
      .trim()
  )
  const id = createHash('sha256')
    .update(gitCommonDir)
    .digest('hex')
    .slice(0, 12)
  // `<repo>/.git` for a normal repo; a bare repo is the folder itself
  const name =
    basename(gitCommonDir) === '.git'
      ? basename(dirname(gitCommonDir))
      : basename(gitCommonDir).replace(/\.git$/, '')
  return { id, name }
}

// The repo's page on GitHub, from the `origin` remote of the repo at
// `projectPath`, or `null` with no `origin` or one that isn't on github.com
// (`githubUrl`).
export function projectGithubUrl(projectPath: string): string | null {
  let remote: string
  try {
    remote = execFileSync('git', ['remote', 'get-url', 'origin'], {
      cwd: projectPath,
      // "No such remote" isn't worth printing to the server's console
      stdio: ['ignore', 'pipe', 'pipe'],
    }).toString()
  } catch {
    return null
  }
  return githubUrl(remote)
}
