import { execSync } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { type FSWatcher, watch } from 'node:fs'
import { getWorktrees } from '@monorepo/filesystem/src/git'
import type { Task } from '@monorepo/filesystem/src/task'
import { Worktree } from '@monorepo/filesystem/src/worktree'

export class Project extends EventEmitter<{
  'worktree.added': [Worktree]
  'worktree.removed': [Worktree]
  // A worktree's branch changed (`Worktree.branch`)
  'worktree.changed': [Worktree]
  'task.added': [Task, Worktree]
  'task.removed': [Task, Worktree]
  'task.changed': [Task, Worktree]
}> {
  path: string
  worktrees = new Map<string, Worktree>()
  private watcher: FSWatcher | undefined

  get isWatching() {
    return this.watcher !== undefined
  }

  constructor(path: string) {
    super()
    this.path = path
    this.sync()
    this.watch()
  }

  unwatch() {
    this.watcher?.close()
    this.watcher = undefined
    this.worktrees.forEach((worktree) => {
      worktree.unwatch()
    })
  }

  private watch() {
    const gitDir = execSync(
      'git rev-parse --path-format=absolute --git-common-dir',
      {
        cwd: this.path,
      }
    )
      .toString()
      .trim()

    // linked worktrees are registered under <git-dir>/worktrees
    this.watcher = watch(
      gitDir,
      { recursive: true },
      (_eventType, filename) => {
        if (filename?.startsWith('worktrees')) this.sync()
      }
    )
  }

  private sync() {
    const current = new Set(getWorktrees(this.path))

    for (const path of current) {
      if (!this.worktrees.has(path)) this.onWorktreeAdded(path)
    }
    for (const path of this.worktrees.keys()) {
      if (!current.has(path)) this.onWorktreeRemoved(path)
    }
  }

  private onWorktreeAdded(path: string) {
    const worktree = new Worktree(path)
    worktree.on('task.added', (task, worktree) =>
      this.emit('task.added', task, worktree)
    )
    worktree.on('task.removed', (task, worktree) =>
      this.emit('task.removed', task, worktree)
    )
    worktree.on('task.changed', (task, worktree) =>
      this.emit('task.changed', task, worktree)
    )
    worktree.on('branch.changed', (worktree) =>
      this.emit('worktree.changed', worktree)
    )
    this.worktrees.set(path, worktree)
    this.emit('worktree.added', worktree)
  }

  private onWorktreeRemoved(path: string) {
    const worktree = this.worktrees.get(path)
    if (!worktree) return

    worktree.unwatch()
    this.worktrees.delete(path)
    this.emit('worktree.removed', worktree)
  }
}
