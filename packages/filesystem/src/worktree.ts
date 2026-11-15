import { EventEmitter } from 'node:events'
import {
  existsSync,
  type FSWatcher,
  readdirSync,
  statSync,
  watch,
} from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { worktreeBranch, worktreeGitDir } from '@monorepo/filesystem/src/git'
import { Task, taskId } from '@monorepo/filesystem/src/task'

export class Worktree extends EventEmitter<{
  'task.added': [Task, Worktree]
  'task.removed': [Task, Worktree]
  'task.changed': [Task, Worktree]
  // The worktree is on another branch (or on none) than before
  'branch.changed': [Worktree]
}> {
  path: string
  tasks = new Map<string, Task>()
  // The branch checked out here (`main`, `tasks/abc`); `null` on a
  // detached HEAD. Follows a checkout, a rename of the branch and the like.
  branch: string | null
  private tasksPath: string
  private watcher: FSWatcher | undefined
  private headWatcher: FSWatcher | undefined

  get isWatching() {
    return this.watcher !== undefined
  }

  constructor(path: string) {
    super()
    this.path = path
    this.tasksPath = join(path, 'tasks')
    this.branch = worktreeBranch(path)
    this.sync()
    this.watch()
    this.watchHead()
  }

  unwatch() {
    this.watcher?.close()
    this.watcher = undefined
    this.headWatcher?.close()
    this.headWatcher = undefined
    this.tasks.forEach((task) => {
      task.unwatch()
    })
  }

  // The whole worktree is watched (works even if `tasks/` doesn't exist yet); events outside it are ignored
  private watch() {
    this.watcher = watch(
      this.path,
      { recursive: true },
      (_eventType, filename) => {
        if (filename === null) return

        if (filename === 'tasks') {
          this.sync()
          return
        }
        if (dirname(filename) !== 'tasks') return

        const name = basename(filename)
        const filePath = join(this.path, filename)
        const exists = existsSync(filePath)
        const isFile = exists && statSync(filePath).isFile()
        const known = this.tasks.has(taskId(name))

        if (isFile && !known) this.onTaskAdded(name)
        else if (!isFile && known) this.onTaskRemoved(name)
      }
    )
  }

  // The branch is what the worktree's `HEAD` points at, a file in its git
  // folder (which, for a linked worktree, is outside it). Git replaces the
  // file rather than writing to it, so the folder is watched, not the file.
  private watchHead() {
    const gitDir = worktreeGitDir(this.path)
    if (gitDir === undefined) return
    try {
      this.headWatcher = watch(gitDir, (_eventType, filename) => {
        if (filename === 'HEAD') this.syncBranch()
      })
    } catch (error) {
      console.error(`Can't watch the branch of ${this.path}:`, error)
    }
  }

  private syncBranch() {
    const branch = worktreeBranch(this.path)
    if (branch === this.branch) return
    this.branch = branch
    this.emit('branch.changed', this)
  }

  private sync() {
    const files = existsSync(this.tasksPath)
      ? readdirSync(this.tasksPath, { withFileTypes: true })
          .filter((entry) => entry.isFile())
          .map((entry) => entry.name)
      : []
    const ids = new Set(files.map(taskId))

    for (const id of [...this.tasks.keys()]) {
      if (!ids.has(id)) this.onTaskRemoved(id)
    }
    for (const filename of files) {
      if (!this.tasks.has(taskId(filename))) this.onTaskAdded(filename)
    }
  }

  private onTaskAdded(filename: string) {
    const task = new Task(join(this.tasksPath, filename))
    task.on('changed', (changedTask) =>
      this.emit('task.changed', changedTask, this)
    )
    this.tasks.set(task.id, task)
    this.emit('task.added', task, this)
  }

  private onTaskRemoved(filename: string) {
    const id = taskId(filename)
    const task = this.tasks.get(id)
    if (!task) return

    task.unwatch()
    this.tasks.delete(id)
    this.emit('task.removed', task, this)
  }
}
