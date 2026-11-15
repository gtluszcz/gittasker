import { execFileSync, execSync } from 'node:child_process'

export function getWorktrees(repoPath: string): string[] {
  try {
    // Returns list of paths and branches
    const output = execSync('git worktree list', { cwd: repoPath }).toString()
    return output
      .split('\n')
      .map((line) => line.trim().split(/\s+/)[0]) // The path
      .filter((path): path is string => path?.includes('/') ?? false)
  } catch (error) {
    console.error('Failed to list git worktrees:', error)
    return []
  }
}

// The branch checked out in the worktree at `path` (`main`,
// `tasks/abc`), or `null` when it's on none (a detached HEAD) or git
// can't say (the folder is gone)
export function worktreeBranch(path: string): string | null {
  try {
    const branch = execFileSync(
      'git',
      ['symbolic-ref', '--short', '-q', 'HEAD'],
      { cwd: path, stdio: ['ignore', 'pipe', 'ignore'] }
    )
      .toString()
      .trim()
    return branch === '' ? null : branch
  } catch {
    return null
  }
}

// The git folder of the worktree at `path`, which holds its `HEAD`:
// `<repo>/.git` for the main worktree, `<repo>/.git/worktrees/<name>` for
// a linked one. `undefined` when git can't say.
export function worktreeGitDir(path: string): string | undefined {
  try {
    return execFileSync('git', ['rev-parse', '--absolute-git-dir'], {
      cwd: path,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .trim()
  } catch {
    return undefined
  }
}
