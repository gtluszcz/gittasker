import { execFileSync } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { gitFetch } from '@monorepo/server/src/gitFetch'

// Real repos in a temporary folder: `origin.git` (bare), `theirs` (another
// developer's clone, which pushes) and `ours` (the clone that's fetched)
let root: string
let origin: string
let theirs: string
let ours: string

function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', args, {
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
    .toString()
    .trim()
}

function commit(cwd: string, file: string) {
  writeFileSync(join(cwd, file), file)
  git(cwd, 'add', file)
  git(cwd, 'commit', '-q', '-m', `Add ${file}`)
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'gittasker-fetch-'))
  origin = join(root, 'origin.git')
  theirs = join(root, 'theirs')
  ours = join(root, 'ours')
  git(root, 'init', '-q', '--bare', '-b', 'main', origin)
  git(root, 'clone', '-q', origin, theirs)
  git(theirs, 'checkout', '-q', '-b', 'main')
  commit(theirs, 'first')
  git(theirs, 'push', '-q', 'origin', 'main')
  git(root, 'clone', '-q', origin, ours)
})

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

describe('gitFetch', () => {
  it('brings in a branch pushed elsewhere and new commits', async () => {
    git(theirs, 'checkout', '-q', '-b', 'feature')
    commit(theirs, 'second')
    git(theirs, 'push', '-q', 'origin', 'feature')
    git(theirs, 'checkout', '-q', 'main')
    commit(theirs, 'third')
    git(theirs, 'push', '-q', 'origin', 'main')

    await gitFetch(ours)

    expect(git(ours, 'rev-parse', 'origin/feature')).toBe(
      git(theirs, 'rev-parse', 'feature')
    )
    expect(git(ours, 'rev-parse', 'origin/main')).toBe(
      git(theirs, 'rev-parse', 'main')
    )
  })

  it('removes the remote-tracking branch of a branch deleted on the remote', async () => {
    git(theirs, 'push', '-q', 'origin', 'main:gone')
    await gitFetch(ours)
    expect(git(ours, 'branch', '-r')).toContain('origin/gone')

    git(theirs, 'push', '-q', 'origin', '--delete', 'gone')
    await gitFetch(ours)
    expect(git(ours, 'branch', '-r')).not.toContain('origin/gone')
  })

  it('leaves the local branch, the index and the working tree alone', async () => {
    writeFileSync(join(ours, 'first'), 'edited')
    writeFileSync(join(ours, 'staged'), 'staged')
    git(ours, 'add', 'staged')
    const head = git(ours, 'rev-parse', 'HEAD')
    const status = git(ours, 'status', '--porcelain')
    commit(theirs, 'second')
    git(theirs, 'push', '-q', 'origin', 'main')

    await gitFetch(ours)

    expect(git(ours, 'rev-parse', 'origin/main')).not.toBe(head)
    expect(git(ours, 'rev-parse', 'HEAD')).toBe(head)
    expect(git(ours, 'rev-parse', 'main')).toBe(head)
    expect(git(ours, 'status', '--porcelain')).toBe(status)
    expect(readFileSync(join(ours, 'first'), 'utf8')).toBe('edited')
    expect(existsSync(join(ours, 'second'))).toBe(false)
  })

  it('works from a subfolder of the repo', async () => {
    commit(theirs, 'second')
    git(theirs, 'push', '-q', 'origin', 'main')
    git(ours, 'worktree', 'add', '-q', join(root, 'worktree'), '-b', 'work')
    await gitFetch(join(root, 'worktree'))
    expect(git(ours, 'rev-parse', 'origin/main')).toBe(
      git(theirs, 'rev-parse', 'main')
    )
  })

  it('rejects with git’s reason when the remote can’t be reached', async () => {
    git(ours, 'remote', 'set-url', 'origin', join(root, 'missing.git'))
    await expect(gitFetch(ours)).rejects.toThrow(/missing\.git/)
  })

  it('rejects when there is no origin remote', async () => {
    git(ours, 'remote', 'remove', 'origin')
    await expect(gitFetch(ours)).rejects.toThrow(/origin/)
  })

  // A remote that never answers: git runs this script in place of ssh
  function hangingRemote() {
    const ssh = join(root, 'ssh.sh')
    writeFileSync(
      ssh,
      '#!/bin/sh\necho "$@" > "$(dirname "$0")/ssh-args"\nsleep 30\n'
    )
    chmodSync(ssh, 0o755)
    git(ours, 'config', 'core.sshCommand', ssh)
    git(ours, 'remote', 'set-url', 'origin', 'git@example.invalid:owner/repo')
  }

  it('stops a fetch that takes too long, and what it started', async () => {
    hangingRemote()
    const started = Date.now()
    await expect(gitFetch(ours, { timeoutMs: 1000 })).rejects.toThrow(
      'Timed out after 1 seconds'
    )
    // Not the script's 30 seconds: it was stopped with git
    expect(Date.now() - started).toBeLessThan(10_000)
  })

  it('runs the user’s ssh command in batch mode, so it can’t ask', async () => {
    hangingRemote()
    await expect(gitFetch(ours, { timeoutMs: 1000 })).rejects.toThrow()
    expect(readFileSync(join(root, 'ssh-args'), 'utf8')).toContain(
      '-o BatchMode=yes'
    )
  })

  it('stops when its signal aborts', async () => {
    hangingRemote()
    const abort = new AbortController()
    const fetch = gitFetch(ours, { signal: abort.signal })
    setTimeout(() => {
      abort.abort()
    }, 500)
    await expect(fetch).rejects.toThrow('Stopped')
  })

  it('doesn’t start with a signal that has already aborted', async () => {
    const abort = new AbortController()
    abort.abort()
    await expect(gitFetch(ours, { signal: abort.signal })).rejects.toThrow()
  })
})
