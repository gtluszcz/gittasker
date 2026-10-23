import { execSync } from 'node:child_process'
import { EventEmitter } from 'node:events'
import {
  existsSync,
  type FSWatcher,
  readdirSync,
  readFileSync,
  statSync,
  watch,
} from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'
import { getWorktrees } from '@monorepo/filesystem/src/git'

function taskId(filename: string) {
  return basename(filename, extname(filename))
}

export class Task extends EventEmitter<{ changed: [Task] }> {
  path: string
  id: string
  content = ''
  lastModified = 0
  private watcher: FSWatcher | undefined

  get isWatching() {
    return this.watcher !== undefined
  }

  constructor(path: string) {
    super()
    this.path = path
    this.id = taskId(path)
    this.sync()
    this.watch()
  }

  unwatch() {
    this.watcher?.close()
    this.watcher = undefined
  }

  private watch() {
    this.watcher = watch(this.path, (eventType) => {
      this.sync()
      // editors that save via rename-and-replace leave the watcher on the old inode
      if (eventType === 'rename' && existsSync(this.path)) {
        this.unwatch()
        this.watch()
      }
    })
  }

  private sync() {
    try {
      const content = readFileSync(this.path, 'utf8')
      const lastModified = statSync(this.path).mtimeMs
      const changed =
        content !== this.content || lastModified !== this.lastModified
      this.content = content
      this.lastModified = lastModified
      if (changed) this.emit('changed', this)
    } catch {
      // file is gone; the Worktree watcher will remove this task
    }
  }
}

export class Worktree extends EventEmitter<{
  'task.added': [Task, Worktree]
  'task.removed': [Task, Worktree]
  'task.changed': [Task, Worktree]
}> {
  path: string
  tasks = new Map<string, Task>()
  private tasksPath: string
  private watcher: FSWatcher | undefined

  get isWatching() {
    return this.watcher !== undefined
  }

  constructor(path: string) {
    super()
    this.path = path
    this.tasksPath = join(path, 'tasks')
    this.sync()
    this.watch()
  }

  unwatch() {
    this.watcher?.close()
    this.watcher = undefined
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

export class Project extends EventEmitter<{
  'worktree.added': [Worktree]
  'worktree.removed': [Worktree]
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
