import { execFileSync } from 'node:child_process'

// The names a project's final branch can have, the first one the project
// has winning. The one place they're named: a setting for the final branch
// would replace `readFinalBranch`'s result.
export const FINAL_BRANCH_CANDIDATES = ['main', 'master'] as const

// A project's final branch: a task with no copy on it is a draft (a copy
// is on it when it's in a worktree that has the branch checked out, or on
// the remote's branch of that name). The first of
// `FINAL_BRANCH_CANDIDATES` the project has (`branches`: the names of its
// local branches and of the remote's), so `main`, or `master` for a
// project with no `main`; `main` for one with neither.
export function chooseFinalBranch(branches: Iterable<string>): string {
  const names = new Set(branches)
  return (
    FINAL_BRANCH_CANDIDATES.find((name) => names.has(name)) ??
    FINAL_BRANCH_CANDIDATES[0]
  )
}

// The final branch of the repo at `cwd` (any folder of it), as its branches
// are now: a candidate counts when it's a local branch or a
// remote-tracking branch of `remote`.
export function readFinalBranch(cwd: string, remote = 'origin'): string {
  const prefixes = ['refs/heads/', `refs/remotes/${remote}/`]
  const output = execFileSync(
    'git',
    [
      'for-each-ref',
      '--format=%(refname)',
      ...prefixes.flatMap((prefix) =>
        FINAL_BRANCH_CANDIDATES.map((name) => `${prefix}${name}`)
      ),
    ],
    { cwd, stdio: ['ignore', 'pipe', 'pipe'] }
  ).toString()
  const names: string[] = []
  for (const refname of output.split('\n')) {
    // A pattern also matches refs under it (`refs/heads/main/x`): only
    // the exact names count
    for (const prefix of prefixes) {
      if (refname.startsWith(prefix)) names.push(refname.slice(prefix.length))
    }
  }
  return chooseFinalBranch(names)
}
