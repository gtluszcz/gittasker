import { readFile, rename } from 'node:fs/promises'
import { join } from 'node:path'
import { writeJsonAtomically } from '@monorepo/server/src/dataStore'
import { isProjectId } from '@monorepo/server/src/projectInfo'

// The most text a project's setup can be, far above a real one (a few
// kilobytes)
const MAX_SETUP_LENGTH = 1_000_000

// What `<dataDir>/dashboards.json` holds: each project's dashboard setup,
// by project id. The form of a setup, and its format version, are the web's
// (`dashboardSetup/` in the web package): this process only keeps JSON
// objects. Other top-level keys are kept when the file is rewritten.
type StoredDashboards = {
  projects: Record<string, unknown>
  [key: string]: unknown
}

export type DashboardStore = {
  // The text stored for a project, or `null`. Rejects for anything but a
  // project id.
  read: (projectId: unknown) => Promise<string | null>
  // Stores a project's setup, or removes it (`null`). Rejects for anything
  // but a project id, and a JSON object of a sensible size.
  write: (projectId: unknown, setup: unknown) => Promise<void>
  // Resolves when every read and write asked for so far has finished
  settled: () => Promise<void>
}

// The dashboard setups of `dataDir`, in a file of their own: `data.json` is
// the server's. The page isn't trusted, so what it sends is checked here,
// and the file's path never depends on it: a project id is only a key, and
// its form rules out keys like `__proto__`.
//
// There's no cache: the packaged app and a dev app can share the folder, so
// every read and write reads the file, and a write changes one project's
// entry of what's there. Writes are atomic, so neither can see, or leave,
// half a file. Within this process they run one at a time, in the order
// they came, so a read sees the writes before it.
export function createDashboardStore(dataDir: string): DashboardStore {
  const file = join(dataDir, 'dashboards.json')

  // The tail of the queue; it never rejects, so one failure doesn't block
  // what comes after it
  let tail: Promise<unknown> = Promise.resolve()
  const enqueue = <T>(run: () => Promise<T>): Promise<T> => {
    const result = tail.then(run)
    tail = result.catch(() => undefined)
    return result
  }

  // The file's content, or `undefined` if it's there but can't be read as
  // setups; a missing file is no setups
  const load = async (): Promise<StoredDashboards | undefined> => {
    let text: string
    try {
      text = await readFile(file, 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return { projects: {} }
      }
      throw error
    }
    const data = parse(text)
    if (data === undefined) console.error(`Can't read ${file}`)
    return data
  }

  // A file that can't be read is never overwritten: it's moved aside, and
  // only when there's something to store, so just opening a project leaves
  // it where it is
  const setAside = async (): Promise<StoredDashboards> => {
    const backup = join(
      dataDir,
      `dashboards.unreadable-${String(Date.now())}.json`
    )
    await rename(file, backup)
    console.error(`Moved the unreadable ${file} to ${backup}`)
    return { projects: {} }
  }

  return {
    read: (projectId) => {
      if (!isProjectId(projectId)) return rejectProjectId(projectId)
      return enqueue(async () => {
        const data = await load()
        const setup = data?.projects[projectId]
        return setup === undefined ? null : JSON.stringify(setup)
      })
    },
    write: (projectId, setup) => {
      if (!isProjectId(projectId)) return rejectProjectId(projectId)
      const parsed = setup === null ? null : parseSetup(setup)
      if (parsed instanceof Error) return Promise.reject(parsed)
      return enqueue(async () => {
        const loaded = await load()
        if (parsed === null) {
          if (loaded === undefined || !(projectId in loaded.projects)) return
          // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
          delete loaded.projects[projectId]
          await writeJsonAtomically(file, loaded)
          return
        }
        const data = loaded ?? (await setAside())
        data.projects[projectId] = parsed
        await writeJsonAtomically(file, data)
      })
    },
    settled: async () => {
      await tail
    },
  }
}

function rejectProjectId(projectId: unknown): Promise<never> {
  return Promise.reject(new Error(`Not a project id: ${String(projectId)}`))
}

// The setup the page sent, as the JSON object to store, or why it won't be
// stored
function parseSetup(setup: unknown): object | Error {
  if (typeof setup !== 'string') return new Error('A setup must be text')
  if (setup.length > MAX_SETUP_LENGTH) return new Error('Setup too long')
  let parsed: unknown
  try {
    parsed = JSON.parse(setup)
  } catch {
    return new Error('A setup must be JSON')
  }
  return isObject(parsed) ? parsed : new Error('A setup must be a JSON object')
}

// The file's text as setups, or `undefined` if it isn't
function parse(text: string): StoredDashboards | undefined {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return undefined
  }
  if (!isObject(data) || !isObject(data['projects'])) return undefined
  return { ...data, projects: data['projects'] }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
