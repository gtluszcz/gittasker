import { execSync } from 'node:child_process'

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
