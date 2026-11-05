import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { Task } from '@monorepo/filesystem/src/task'

describe('Task', () => {
  const dirs: string[] = []
  const tasks: Task[] = []

  afterEach(() => {
    tasks.splice(0).forEach((task) => {
      task.unwatch()
    })
    dirs.splice(0).forEach((dir) => {
      rmSync(dir, { recursive: true, force: true })
    })
  })

  function createTask(text: string) {
    const dir = mkdtempSync(join(tmpdir(), 'gittasker-task-'))
    dirs.push(dir)
    const path = join(dir, 'abc.md')
    writeFileSync(path, text)
    const task = new Task(path)
    tasks.push(task)
    return { task, path }
  }

  it('parses its file', () => {
    const { task } = createTask('---\ntitle: A\nversion: 1\n---\nBody\n')

    expect(task.id).toBe('abc')
    expect(task.content).toEqual({
      title: 'A',
      version: 8,
      status: 'finished',
      updatedAt: '2026-10-25T09:59:31.862Z',
      summary: '',
      areas: [],
      related: [],
      pr: null,
      type: 'feature',
      createdAt: '2025-11-20T09:19:47.000Z',
      tags: [],
      blockedBy: [],
      description: 'Body',
    })
  })

  it('holds the error for a broken file', () => {
    const { task } = createTask('no frontmatter')

    expect(task.content).toEqual(new Error('Missing frontmatter'))
  })

  it('re-parses and emits changed when the file changes', async () => {
    const { task, path } = createTask('broken')
    // fs.watch may miss writes made right after it starts, so keep writing
    // until the change is seen
    const write = () => {
      writeFileSync(path, '---\ntitle: Fixed\nversion: 1\n---\n')
    }
    const timer = setInterval(write, 100)
    const changed = new Promise<Task>((resolve) => {
      task.once('changed', resolve)
    }).finally(() => {
      clearInterval(timer)
    })
    write()

    expect(await changed).toBe(task)
    expect(task.content).toMatchObject({ title: 'Fixed' })
  })
})
