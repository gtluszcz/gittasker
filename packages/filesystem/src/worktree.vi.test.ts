import { execFileSync } from 'node:child_process'
import { mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Project } from '@monorepo/filesystem/src/project'
import { Worktree } from '@monorepo/filesystem/src/worktree'

describe('Worktree', () => {
  // A real repo in a temporary folder, on `main`, with one commit
  let root: string
  let repo: string
  const watched: { unwatch: () => void }[] = []

  function git(cwd: string, ...args: string[]) {
    execFileSync('git', args, {
      cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: 'Test',
        GIT_AUTHOR_EMAIL: 'test@example.com',
        GIT_COMMITTER_NAME: 'Test',
        GIT_COMMITTER_EMAIL: 'test@example.com',
      },
    })
  }

  function watchWorktree(path: string) {
    const worktree = new Worktree(path)
    watched.push(worktree)
    return worktree
  }

  // Runs `change` until `worktree` reports `branch`: `fs.watch` may miss
  // what happens right after it starts
  async function untilBranch(
    worktree: Worktree,
    branch: string | null,
    change: () => void
  ) {
    const changed = new Promise<void>((resolve) => {
      worktree.on('branch.changed', () => {
        if (worktree.branch === branch) resolve()
      })
    })
    const timer = setInterval(change, 100)
    change()
    try {
      await changed
    } finally {
      clearInterval(timer)
    }
  }

  beforeEach(() => {
    // The real path, as git reports worktrees
    root = realpathSync(mkdtempSync(join(tmpdir(), 'gittasker-worktree-')))
    repo = join(root, 'repo')
    git(root, 'init', '-q', '-b', 'main', 'repo')
    git(repo, 'commit', '-q', '--allow-empty', '-m', 'First')
  })

  afterEach(() => {
    watched.splice(0).forEach((item) => {
      item.unwatch()
    })
    rmSync(root, { recursive: true, force: true })
  })

  it('reports the branch it’s on', () => {
    expect(watchWorktree(repo).branch).toBe('main')
    git(repo, 'worktree', 'add', '-q', join(root, 'linked'), '-b', 'tasks/a')
    expect(watchWorktree(join(root, 'linked')).branch).toBe('tasks/a')
  })

  it('reports no branch on a detached HEAD', () => {
    git(repo, 'checkout', '-q', '--detach')
    expect(watchWorktree(repo).branch).toBeNull()
  })

  it('follows a checkout of another branch, and a detached HEAD', async () => {
    const worktree = watchWorktree(repo)
    await untilBranch(worktree, 'tasks/b', () => {
      git(repo, 'checkout', '-q', '-B', 'tasks/b')
    })
    expect(worktree.branch).toBe('tasks/b')
    await untilBranch(worktree, null, () => {
      git(repo, 'checkout', '-q', '--detach')
    })
    await untilBranch(worktree, 'main', () => {
      git(repo, 'checkout', '-q', 'main')
    })
  })

  it('follows a checkout in a linked worktree, through its project', async () => {
    const linked = join(root, 'linked')
    git(repo, 'worktree', 'add', '-q', linked, '-b', 'tasks/a')
    const project = new Project(repo)
    watched.push(project)
    const worktree = project.worktrees.get(linked)
    if (worktree === undefined) throw new Error('No linked worktree')
    const changes: (string | null)[] = []
    project.on('worktree.changed', (changed) => {
      if (changed === worktree) changes.push(changed.branch)
    })
    await untilBranch(worktree, 'tasks/c', () => {
      git(linked, 'checkout', '-q', '-B', 'tasks/c')
    })
    expect(changes).toContain('tasks/c')
    expect(project.worktrees.get(repo)?.branch).toBe('main')
  })

  it('stops following when unwatched', async () => {
    const worktree = watchWorktree(repo)
    worktree.unwatch()
    git(repo, 'checkout', '-q', '-b', 'tasks/d')
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(worktree.branch).toBe('main')
  })
})
