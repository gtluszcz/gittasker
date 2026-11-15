import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  chooseFinalBranch,
  readFinalBranch,
} from '@monorepo/filesystem/src/finalBranch'

describe('chooseFinalBranch', () => {
  it('is main when the project has it', () => {
    expect(chooseFinalBranch(['tasks/a', 'main'])).toBe('main')
  })

  it('is master for a project with no main', () => {
    expect(chooseFinalBranch(['master', 'tasks/a'])).toBe('master')
  })

  it('is main when the project has both', () => {
    expect(chooseFinalBranch(['master', 'main'])).toBe('main')
  })

  it('is main for a project with neither', () => {
    expect(chooseFinalBranch([])).toBe('main')
    expect(chooseFinalBranch(['develop', 'main/x', 'mainline'])).toBe('main')
  })
})

describe('readFinalBranch', () => {
  // Real repos in a temporary folder: `origin.git` (bare) and `repo`
  let root: string
  let origin: string
  let repo: string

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

  // A repo whose first branch is `branch`, with one commit
  function init(branch: string) {
    git(root, 'init', '-q', '-b', branch, 'repo')
    git(repo, 'commit', '-q', '--allow-empty', '-m', 'First')
  }

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'gittasker-final-'))
    origin = join(root, 'origin.git')
    repo = join(root, 'repo')
    git(root, 'init', '-q', '--bare', 'origin.git')
  })

  afterEach(() => {
    rmSync(root, { recursive: true, force: true })
  })

  it('is a local main, pushed or not', () => {
    init('main')
    expect(readFinalBranch(repo)).toBe('main')
  })

  it('is master for a repo with no main', () => {
    init('master')
    expect(readFinalBranch(repo)).toBe('master')
  })

  it('is main for a repo with neither, or with only branches under those names', () => {
    init('develop')
    expect(readFinalBranch(repo)).toBe('main')
    git(repo, 'branch', 'master/old')
    expect(readFinalBranch(repo)).toBe('main')
  })

  it('counts a main that’s only on origin, over a local master', () => {
    init('main')
    git(repo, 'remote', 'add', 'origin', origin)
    git(repo, 'push', '-q', 'origin', 'main')
    git(repo, 'checkout', '-q', '-b', 'master')
    git(repo, 'branch', '-q', '-D', 'main')
    expect(readFinalBranch(repo)).toBe('main')
  })

  it('counts no other remote’s branches', () => {
    init('master')
    git(repo, 'remote', 'add', 'upstream', origin)
    git(repo, 'push', '-q', 'upstream', 'master:main')
    git(repo, 'fetch', '-q', 'upstream')
    expect(readFinalBranch(repo)).toBe('master')
  })

  it('answers from a subfolder and a linked worktree', () => {
    init('master')
    git(repo, 'worktree', 'add', '-q', join(root, 'linked'), '-b', 'tasks/a')
    expect(readFinalBranch(join(root, 'linked'))).toBe('master')
  })
})
