import { EventEmitter } from 'node:events'
import {
  existsSync,
  type FSWatcher,
  readFileSync,
  statSync,
  watch,
} from 'node:fs'
import { basename, extname } from 'node:path'
import { type Content, parseContent } from '@monorepo/filesystem/src/content'

export function taskId(filename: string) {
  return basename(filename, extname(filename))
}

export class Task extends EventEmitter<{ changed: [Task] }> {
  path: string
  id: string
  // The parsed task, or why the file couldn't be parsed or migrated
  content: Content | Error = new Error('File not read yet')
  lastModified = 0
  private text: string | undefined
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
      const text = readFileSync(this.path, 'utf8')
      const lastModified = statSync(this.path).mtimeMs
      const changed = text !== this.text || lastModified !== this.lastModified
      this.content = parseContent(text)
      this.text = text
      this.lastModified = lastModified
      if (changed) this.emit('changed', this)
    } catch {
      // file is gone; the Worktree watcher will remove this task
    }
  }
}
