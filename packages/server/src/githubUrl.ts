// No Node imports: the web may use this too.

// `owner/repo` at the end of a remote: GitHub's allowed characters, an
// optional `.git` and an optional trailing slash
const ownerRepo = String.raw`([\w.-]+)/([\w.-]+?)(?:\.git)?/?`

// `git@github.com:owner/repo.git` (scp-like syntax; any user, or none)
const scpLike = new RegExp(
  String.raw`^(?:[^@/:]+@)?github\.com:/?${ownerRepo}$`,
  'i'
)

// `https://github.com/owner/repo(.git)`, `ssh://git@github.com/owner/repo.git`
// and the like: any of git's URL schemes, an optional user and port
const urlLike = new RegExp(
  String.raw`^(?:https?|ssh|git|git\+ssh|ssh\+git)://(?:[^@/]+@)?github\.com(?::\d+)?/${ownerRepo}$`,
  'i'
)

// The repo's page on GitHub (`https://github.com/owner/repo`) for a git
// remote URL on github.com, or `null` for any other remote (another host,
// a local path, not a repo URL).
export function githubUrl(remote: string): string | null {
  const trimmed = remote.trim()
  const match = scpLike.exec(trimmed) ?? urlLike.exec(trimmed)
  if (match === null) return null
  const [, owner, repo] = match
  if (owner === undefined || repo === undefined) return null
  return `https://github.com/${owner}/${repo}`
}
