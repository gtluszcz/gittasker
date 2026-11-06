import type { z } from 'zod'
import { migrate } from '@monorepo/web/src/dashboardSetup/migrations'
import { storedForm } from '@monorepo/web/src/dashboardSetup/profiles'
import type { ProjectProfiles } from '@monorepo/web/src/dashboardSetup/profiles'
import {
  LATEST_VERSION,
  VERSIONS,
} from '@monorepo/web/src/dashboardSetup/versions'
import type { Content } from '@monorepo/web/src/dashboardSetup/versions'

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

// A stored setup's text, as the latest version
export function parseSetup(text: string): Content | Error {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    return new Error(`Invalid JSON: ${reason}`)
  }
  return parseVersioned(data, VERSIONS, migrate)
}

// The text a setup is stored as, always in the latest version. `unreadable`
// is what was stored before, if it couldn't be read (`loadSetup`).
export function serializeSetup(
  { current, profiles }: ProjectProfiles,
  unreadable: string | undefined
): string {
  return JSON.stringify({
    version: LATEST_VERSION,
    current,
    profiles: profiles.map(storedForm),
    unreadable,
  })
}

// The unreadable data `text` keeps, if any. Outside every version's schema,
// so a new version doesn't have to carry it: any stored setup can have it.
export function keptUnreadable(text: string): string | undefined {
  try {
    const data: unknown = JSON.parse(text)
    const kept = isRecord(data) ? data['unreadable'] : undefined
    return typeof kept === 'string' ? kept : undefined
  } catch {
    return undefined
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
