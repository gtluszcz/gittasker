import { EventEmitter } from 'node:events'
import {
  existsSync,
  type FSWatcher,
  readdirSync,
  statSync,
  watch,
} from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { Task, taskId } from '@monorepo/filesystem/src/task'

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
