import { readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { writeJsonAtomically } from '@monorepo/server/src/dataStore'
import { isProjectId } from '@monorepo/server/src/projectInfo'
import { storedProblem } from '@monorepo/web/src/dashboardSetup/parseSetup'

// The most text a project's setup can be, far above a real one (a few
// kilobytes)
const MAX_SETUP_LENGTH = 1_000_000

export type DashboardStore = {
  // The text stored for a project, whatever it is, or `null`. Rejects for
  // anything but a project id.
  read: (projectId: unknown) => Promise<string | null>
  // Stores a project's setup, or removes it (`null`). Rejects for anything
  // but a project id, and a JSON object of a sensible size, and with the
  // reason, leaving the file as it is, if the file can't be read or is from
  // a newer version.
  write: (projectId: unknown, setup: unknown) => Promise<void>
  // Resolves when every read and write asked for so far has finished
  settled: () => Promise<void>
}

// The dashboard setups of `dataDir`: one file per project,
// `dashboards/<project id>.json`, so projects can't affect each other. The
// form of a setup and what to do with one that can't be read are the web's
// (`dashboardSetup/` in the web package): this process only keeps files.
// Before a write it does ask the web's code whether what's there may be
// overwritten (`storedProblem`), as one step in the queue, so the check holds
// whatever the page knew when it opened, and also for a save while the
// window closes, when the page can't wait for an answer. Removing a project's
// setup is the user's own action, and always removes.
//
// The page isn't trusted, so what it sends is checked here, and a file's
// path is built from nothing but a checked project id. Writes are atomic,
// so a read never sees half a file, and they run one at a time, in the
// order they came, so a read sees the writes before it.
export function createDashboardStore(dataDir: string): DashboardStore {
  const fileOf = (projectId: string) =>
    join(dataDir, 'dashboards', `${projectId}.json`)

  // The tail of the queue; it never rejects, so one failure doesn't block
  // what comes after it
  let tail: Promise<unknown> = Promise.resolve()
  const enqueue = <T>(run: () => Promise<T>): Promise<T> => {
    const result = tail.then(run)
    tail = result.catch(() => undefined)
    return result
  }

  // A project's file as it is, or `null`
  const readText = async (projectId: string) => {
    try {
      return await readFile(fileOf(projectId), 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw error
    }
  }

  return {
    read: (projectId) => {
      if (!isProjectId(projectId)) return rejectProjectId(projectId)
      return enqueue(() => readText(projectId))
    },
    write: (projectId, setup) => {
      if (!isProjectId(projectId)) return rejectProjectId(projectId)
      const parsed = setup === null ? null : parseSetup(setup)
      if (parsed instanceof Error) return Promise.reject(parsed)
      const file = fileOf(projectId)
      // In the queue, so what's compared is what's there when it's written
      return enqueue(async () => {
        if (parsed === null) {
          await rm(file, { force: true })
          return
        }
        const problem = storedProblem(await readText(projectId))
        if (problem !== undefined) throw new Error(problem)
        await writeJsonAtomically(file, parsed)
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
  return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
    ? parsed
    : new Error('A setup must be a JSON object')
}
