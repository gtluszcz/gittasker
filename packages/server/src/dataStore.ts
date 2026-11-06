import { randomBytes } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

// What `<dataDir>/data.json` holds. Top-level keys other than `projects`
// are kept as they are when the file is rewritten.
export type StoredData = {
  projects: Record<string, StoredProject>
  [key: string]: unknown
}

export type StoredProject = {
  path: string
}

// `data.json` exists but isn't valid. It's never overwritten, so nothing in
// it is lost; someone has to fix or remove it by hand.
export class DataFileError extends Error {}

export type DataStore = {
  // The file's current content; a missing file is empty data.
  read: () => Promise<StoredData>
  // Runs read → `change` → write, one update at a time, so concurrent
  // updates never lose each other's changes. `change` edits `data` in place
  // and returns a result for the caller; it must be synchronous and do only
  // that (validate and do slow work before calling `update`).
  update: <T>(change: (data: StoredData) => T) => Promise<T>
}

// Writes `data` to `file` as JSON, making its folder if needed. Atomic: a
// crash leaves either the old file or the new one, never half of one, and
// two processes writing at once each leave a whole file.
export async function writeJsonAtomically(file: string, data: unknown) {
  await mkdir(dirname(file), { recursive: true })
  const temp = `${file}.${randomBytes(6).toString('hex')}.tmp`
  try {
    await writeFile(temp, `${JSON.stringify(data, null, 2)}\n`)
    await rename(temp, file)
  } catch (error) {
    await rm(temp, { force: true })
    throw error
  }
}

// The server's own files in `dataDir`. There's no cache: every read and
// update reads the file, so hand edits aren't lost. The queue covers only
// this process, so only one server may use a data folder at a time.
export function createDataStore(dataDir: string): DataStore {
  const file = join(dataDir, 'data.json')

  const read = async (): Promise<StoredData> => {
    let text: string
    try {
      text = await readFile(file, 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return { projects: {} }
      }
      throw error
    }
    return parse(text, file)
  }

  // Atomic, so reads don't need the queue
  const write = (data: StoredData) => writeJsonAtomically(file, data)

  // The tail of the queue; it never rejects, so one failed update doesn't
  // block the ones after it.
  let tail: Promise<unknown> = Promise.resolve()

  const update = <T>(change: (data: StoredData) => T): Promise<T> => {
    const run = tail.then(async () => {
      const data = await read()
      const result = change(data)
      await write(data)
      return result
    })
    tail = run.catch(() => undefined)
    return run
  }

  return { read, update }
}

function parse(text: string, file: string): StoredData {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch (error) {
    throw new DataFileError(
      `${file} is not valid JSON: ${(error as Error).message}`
    )
  }
  if (!isObject(data)) {
    throw new DataFileError(`${file} must hold a JSON object`)
  }
  const projects = data['projects'] ?? {}
  if (!isObject(projects)) {
    throw new DataFileError(`${file}: "projects" must be an object`)
  }
  for (const [id, project] of Object.entries(projects)) {
    if (!isObject(project) || typeof project['path'] !== 'string') {
      throw new DataFileError(`${file}: project "${id}" needs a string "path"`)
    }
  }
  return { ...data, projects: projects as Record<string, StoredProject> }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
