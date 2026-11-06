import type { z } from 'zod'
import { migrate } from '@monorepo/web/src/dashboardSetup/migrations'
import {
  LATEST_VERSION,
  VERSIONS,
} from '@monorepo/web/src/dashboardSetup/versions'
import type { Content } from '@monorepo/web/src/dashboardSetup/versions'

// Reading a stored setup, the one part of `dashboardSetup/` that both hosts
// use too: each checks what a save would overwrite (`storedProblem`). So this
// file and what it imports stay free of anything of the page's: Electron's
// main process bundles it.

// Reads `data` with the schema of the version it declares, then migrates it
// to the latest. The error says why it can't be read. It knows no format,
// so its tests can run a chain of made-up versions.
export function parseVersioned<Any, Latest>(
  data: unknown,
  versions: readonly z.ZodType<Any>[],
  migrate: (content: Any) => Latest | Error
): Latest | Error {
  if (!isRecord(data)) return new Error('Expected key-value pairs')
  // Every schema is tried, oldest first. Each one's `version` is a literal,
  // so only the declared version's schema can accept the data; if it fails
  // on another field instead, that's the error.
  for (const schema of versions) {
    const result = schema.safeParse(data)
    if (result.success) return migrate(result.data)
    const { issues } = result.error
    const declared = issues.every((issue) => issue.path[0] !== 'version')
    const issue = issues[0]
    if (declared && issue) {
      return new Error(`${issue.path.join('.')}: ${issue.message}`)
    }
  }
  return versionError(data['version'])
}

// Why no version's schema took the data's `version`. A version above the
// ones known here is a setup written by a newer build.
function versionError(version: unknown): Error {
  if (version === undefined) return new Error('Missing version')
  if (typeof version !== 'number' || !Number.isInteger(version)) {
    return new Error(`Invalid version: ${JSON.stringify(version)}`)
  }
  return new Error(`Unknown version: ${String(version)}`)
}

// A setup whose version this build doesn't know yet
class NewerVersionError extends Error {}

// A stored setup's text, as the latest version
export function parseSetup(text: string): Content | Error {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    return new Error(`Invalid JSON: ${reason}`)
  }
  const parsed = parseVersioned(data, VERSIONS, migrate)
  return parsed instanceof Error && isNewerVersion(data)
    ? new NewerVersionError(parsed.message)
    : parsed
}

function isNewerVersion(data: unknown): boolean {
  if (!isRecord(data)) return false
  const version = data['version']
  return (
    typeof version === 'number' &&
    Number.isInteger(version) &&
    version > LATEST_VERSION
  )
}

// What the user is told, after "Changes aren't being saved: "
export const NEWER =
  'this project’s dashboard was saved by a newer version of gittasker'
export const DAMAGED = 'this project’s saved dashboard is damaged'

// Why what's stored must be left alone, for the user, or `undefined` if a
// save may go over it: nothing is stored (`null`), or it reads fine at a
// version this build knows, an older one included, since that migrates.
// Damaged data and a newer version are treated the same: neither is ever
// overwritten. This is a real parse, not a look at `version`. Each host runs
// it at the moment of writing, in one step with the write.
export function storedProblem(text: string | null): string | undefined {
  if (text === null) return undefined
  const parsed = parseSetup(text)
  if (!(parsed instanceof Error)) return undefined
  return parsed instanceof NewerVersionError
    ? NEWER
    : `${DAMAGED} (${parsed.message})`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
