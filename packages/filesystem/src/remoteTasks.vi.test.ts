import { execFileSync } from 'node:child_process'
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  createRemoteTaskReader,
  MAX_REMOTE_TASK_BYTES,
  selectRemoteTasks,
  tasksOnBranch,
} from '@monorepo/filesystem/src/remoteTasks'
import type {
  RemoteBranch,
  RemoteTask,
} from '@monorepo/filesystem/src/remoteTasks'
import { parseTaskFile } from '@monorepo/filesystem/src/taskFile/parseTaskFile'

function taskText(title: string, updatedAt = '2026-11-01T10:00:00.000Z') {
  return `---
title: ${title}
version: 8
type: feature
status: to_do
updatedAt: ${updatedAt}
createdAt: 2026-11-01T10:00:00.000Z
summary: >-
  A task
blockedBy: []
---

Body of ${title}
`
}

describe('createRemoteTaskReader', () => {
  // Real repos in a temporary folder: `origin.git` (bare), `theirs` (a
  // teammate's clone, which pushes) and `ours` (the clone that's read)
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

  // Writes the files in `theirs`, commits and pushes them to `branch`,
  // which starts from `main` if it's new
  function push(branch: string, files: Record<string, string | Buffer>) {
    const exists = git(theirs, 'branch', '--list', branch) !== ''
    if (exists) git(theirs, 'checkout', '-q', branch)
    else if (branch === 'main') git(theirs, 'checkout', '-q', '-b', 'main')
    else git(theirs, 'checkout', '-q', '-b', branch, 'main')
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(theirs, path)), { recursive: true })
      writeFileSync(join(theirs, path), content)
    }
    git(theirs, 'add', '-A')
    git(theirs, 'commit', '-q', '--allow-empty', '-m', `Change ${branch}`)
    git(theirs, 'push', '-q', '-f', 'origin', branch)
  }

  function fetch() {
    git(ours, 'fetch', '-q', '--prune', 'origin')
  }

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'gittasker-remote-'))
    origin = join(root, 'origin.git')
    theirs = join(root, 'theirs')
    ours = join(root, 'ours')
    git(root, 'init', '-q', '--bare', '-b', 'main', origin)
    git(root, 'clone', '-q', origin, theirs)
    push('main', { 'tasks/a.md': taskText('A'), 'README.md': 'Readme' })
    git(root, 'clone', '-q', origin, ours)
  })

  afterEach(() => {
    rmSync(root, { recursive: true, force: true })
  })

  // Branch names with their tasks' ids and titles (or errors)
  function summary(branches: RemoteBranch[]) {
    return branches.map((branch) => [
      branch.name,
      branch.tasks.map((task) => [
        task.id,
        task.content instanceof Error
          ? `Error: ${task.content.message}`
          : task.content.title,
      ]),
    ])
  }

  it('reads the task files at the tip of every remote branch, but not origin/HEAD', async () => {
    push('feature', { 'tasks/b.md': taskText('B') })
    fetch()
    expect(git(ours, 'branch', '-r')).toContain('origin/HEAD')

    const branches = await createRemoteTaskReader(ours).read()

    expect(summary(branches)).toEqual([
      [
        'origin/feature',
        [
          ['a', 'A'],
          ['b', 'B'],
        ],
      ],
      ['origin/main', [['a', 'A']]],
    ])
    expect(branches[0]?.tasks[1]).toEqual({
      id: 'b',
      path: 'tasks/b.md',
      content: parseTaskFile(taskText('B')),
    })
  })

  it('reads the remote branches, not what’s checked out', async () => {
    // A local edit and a local commit that were never pushed
    writeFileSync(join(ours, 'tasks/a.md'), taskText('Edited locally'))
    writeFileSync(join(ours, 'tasks/local.md'), taskText('Local only'))
    git(ours, 'add', '-A')
    git(ours, 'commit', '-q', '-m', 'Local work')

    const status = git(ours, 'status', '--porcelain')
    const branches = await createRemoteTaskReader(ours).read()

    expect(summary(branches)).toEqual([['origin/main', [['a', 'A']]]])
    // Nothing was checked out or written
    expect(git(ours, 'status', '--porcelain')).toBe(status)
  })

  it('follows a fetch: changed and new files, new and deleted branches', async () => {
    const reader = createRemoteTaskReader(ours)
    push('gone', { 'tasks/c.md': taskText('C') })
    fetch()
    expect(summary(await reader.read()).map(([name]) => name)).toEqual([
      'origin/gone',
      'origin/main',
    ])

    push('main', { 'tasks/a.md': taskText('A, edited') })
    push('feature', { 'tasks/b.md': taskText('B') })
    git(theirs, 'push', '-q', 'origin', '--delete', 'gone')
    // Not before the fetch
    expect(summary(await reader.read()).map(([name]) => name)).toEqual([
      'origin/gone',
      'origin/main',
    ])

    fetch()
    expect(summary(await reader.read())).toEqual([
      [
        'origin/feature',
        [
          ['a', 'A, edited'],
          ['b', 'B'],
        ],
      ],
      ['origin/main', [['a', 'A, edited']]],
    ])
  })

  it('reads a slash in a branch name, any extension and none', async () => {
    push('tasks/abc', {
      'tasks/b.txt': taskText('B'),
      'tasks/c': taskText('C'),
    })
    fetch()
    const branches = await createRemoteTaskReader(ours).read()
    expect(summary(branches)[1]).toEqual([
      'origin/tasks/abc',
      [
        ['a', 'A'],
        ['b', 'B'],
        ['c', 'C'],
      ],
    ])
    expect(branches[1]?.tasks.map((task) => task.path)).toEqual([
      'tasks/a.md',
      'tasks/b.txt',
      'tasks/c',
    ])
  })

  it('takes only regular files right in the top-level tasks folder', async () => {
    push('feature', {
      'tasks/nested/d.md': taskText('Nested'),
      'packages/app/tasks/e.md': taskText('Elsewhere'),
    })
    symlinkSync('a.md', join(theirs, 'tasks/link.md'))
    push('feature', {})
    fetch()
    const branches = await createRemoteTaskReader(ours).read()
    expect(summary(branches)[0]).toEqual(['origin/feature', [['a', 'A']]])
  })

  it('has no tasks for a branch with no tasks folder, or a tasks that’s a file', async () => {
    git(theirs, 'checkout', '-q', '-b', 'none', 'main')
    git(theirs, 'rm', '-q', '-r', 'tasks')
    push('none', {})
    git(theirs, 'checkout', '-q', '-b', 'file', 'none')
    push('file', { tasks: 'Not a folder' })
    fetch()
    expect(summary(await createRemoteTaskReader(ours).read())).toEqual([
      ['origin/file', []],
      ['origin/main', [['a', 'A']]],
      ['origin/none', []],
    ])
  })

  it('reports a file that isn’t a task file, a binary one and a huge one, and reads the rest', async () => {
    push('feature', {
      'tasks/b.md': 'No frontmatter here',
      'tasks/c.md': Buffer.from([0x00, 0xff, 0xfe, 0x0a, 0x2d, 0x2d, 0x2d]),
      'tasks/d.md': taskText('D') + 'x'.repeat(MAX_REMOTE_TASK_BYTES),
      'tasks/e.md': taskText('E'),
    })
    fetch()
    const branches = await createRemoteTaskReader(ours).read()
    expect(summary(branches)[0]).toEqual([
      'origin/feature',
      [
        ['a', 'A'],
        ['b', 'Error: Missing frontmatter'],
        ['c', 'Error: Missing frontmatter'],
        [
          'd',
          `Error: File too large to read (${String(taskText('D').length + MAX_REMOTE_TASK_BYTES)} bytes)`,
        ],
        ['e', 'E'],
      ],
    ])
  })

  it('keeps the first file by name when two have one id', async () => {
    push('feature', {
      'tasks/a.txt': taskText('A as text'),
    })
    fetch()
    const branches = await createRemoteTaskReader(ours).read()
    expect(branches[0]?.tasks).toHaveLength(1)
    expect(branches[0]?.tasks[0]?.path).toBe('tasks/a.md')
  })

  it('doesn’t parse again what it has read: unchanged files keep their content', async () => {
    const reader = createRemoteTaskReader(ours)
    push('feature', { 'tasks/b.md': taskText('B') })
    fetch()
    const first = await reader.read()
    const again = await reader.read()
    // The same parsed objects, on both branches
    expect(again[0]?.tasks[0]?.content).toBe(first[0]?.tasks[0]?.content)
    expect(first[0]?.tasks[0]?.content).toBe(first[1]?.tasks[0]?.content)

    push('feature', { 'tasks/b.md': taskText('B, edited') })
    fetch()
    const after = await reader.read()
    expect(after[0]?.tasks[0]?.content).toBe(first[0]?.tasks[0]?.content)
    expect(after[0]?.tasks[1]?.content).not.toBe(first[0]?.tasks[1]?.content)
  })

  it('answers concurrent reads alike', async () => {
    const reader = createRemoteTaskReader(ours)
    const [a, b] = await Promise.all([reader.read(), reader.read()])
    expect(summary(a)).toEqual(summary(b))
  })

  it('has no branches for a repo with no origin', async () => {
    git(ours, 'remote', 'remove', 'origin')
    expect(await createRemoteTaskReader(ours).read()).toEqual([])
  })

  it('works from a linked worktree', async () => {
    git(ours, 'worktree', 'add', '-q', join(root, 'worktree'), '-b', 'work')
    const branches = await createRemoteTaskReader(join(root, 'worktree')).read()
    expect(summary(branches)).toEqual([['origin/main', [['a', 'A']]]])
  })

  it('rejects outside a git repo', async () => {
    const outside = mkdtempSync(join(tmpdir(), 'gittasker-outside-'))
    try {
      await expect(createRemoteTaskReader(outside).read()).rejects.toThrow(
        /for-each-ref failed/
      )
    } finally {
      rmSync(outside, { recursive: true, force: true })
    }
  })
})

describe('selectRemoteTasks', () => {
  function parsed(id: string, updatedAt: string, title = id): RemoteTask {
    const content = parseTaskFile(taskText(title, updatedAt))
    return { id, path: `tasks/${id}.md`, content }
  }

  function broken(id: string, reason = 'Missing frontmatter'): RemoteTask {
    return { id, path: `tasks/${id}.md`, content: new Error(reason) }
  }

  function branch(name: string, ...tasks: RemoteTask[]): RemoteBranch {
    return { name, tasks }
  }

  const OLD = '2026-11-01T10:00:00.000Z'
  const NEW = '2026-11-02T10:00:00.000Z'

  // `id: branch` for each chosen copy
  function chosen(branches: RemoteBranch[]) {
    return selectRemoteTasks(branches).map(
      (copy) => `${copy.task.id}: ${copy.branch}`
    )
  }

  it('gives each task once, by id', () => {
    expect(
      chosen([
        branch('origin/main', parsed('b', OLD), parsed('a', OLD)),
        branch('origin/feature', parsed('c', OLD)),
      ])
    ).toEqual(['a: origin/main', 'b: origin/main', 'c: origin/feature'])
  })

  it('takes the copy with the newest updatedAt, whatever the branches’ order', () => {
    const branches = [
      branch('origin/main', parsed('a', OLD)),
      branch('origin/tasks/a', parsed('a', NEW)),
    ]
    expect(chosen(branches)).toEqual(['a: origin/tasks/a'])
    expect(chosen([...branches].reverse())).toEqual(['a: origin/tasks/a'])
  })

  it('takes the branch whose name sorts first on equal updatedAt', () => {
    const branches = [
      branch('origin/main', parsed('a', NEW)),
      branch('origin/feature', parsed('a', NEW)),
      branch('origin/zebra', parsed('a', NEW)),
    ]
    expect(chosen(branches)).toEqual(['a: origin/feature'])
    expect(chosen([...branches].reverse())).toEqual(['a: origin/feature'])
  })

  it('never takes a copy that can’t be parsed over one that can', () => {
    const branches = [
      branch('origin/a-first', broken('a')),
      branch('origin/main', parsed('a', OLD)),
    ]
    expect(chosen(branches)).toEqual(['a: origin/main'])
    expect(chosen([...branches].reverse())).toEqual(['a: origin/main'])
  })

  it('takes an unparsable copy when none parses: the first branch by name', () => {
    const branches = [
      branch('origin/main', broken('a')),
      branch('origin/feature', broken('a', 'Missing title')),
    ]
    const [copy] = selectRemoteTasks(branches)
    expect(copy?.branch).toBe('origin/feature')
    expect(copy?.task.content).toEqual(new Error('Missing title'))
  })

  it('has nothing for no branches', () => {
    expect(selectRemoteTasks([])).toEqual([])
    expect(selectRemoteTasks([branch('origin/main')])).toEqual([])
  })
})

describe('tasksOnBranch', () => {
  const task = (id: string, content: RemoteTask['content']): RemoteTask => ({
    id,
    path: `tasks/${id}.md`,
    content,
  })
  const parsed = (id: string) => task(id, parseTaskFile(taskText(id)))
  const branches: RemoteBranch[] = [
    {
      name: 'origin/main',
      tasks: [parsed('a'), task('b', new Error('Missing frontmatter'))],
    },
    { name: 'origin/tasks/c', tasks: [parsed('a'), parsed('c')] },
  ]

  it('gives the tasks with a copy on the branch, parsed or not', () => {
    expect([...tasksOnBranch(branches, 'origin/main')]).toEqual(['a', 'b'])
    expect([...tasksOnBranch(branches, 'origin/tasks/c')]).toEqual(['a', 'c'])
  })

  it('gives none for a branch the remote doesn’t have', () => {
    expect(tasksOnBranch(branches, 'origin/master').size).toBe(0)
    expect(tasksOnBranch([], 'origin/main').size).toBe(0)
  })
})
