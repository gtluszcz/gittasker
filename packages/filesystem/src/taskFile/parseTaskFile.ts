import { parse as parseYaml } from 'yaml'
import { migrate } from '@monorepo/filesystem/src/taskFile/migrations'
import {
  type Content,
  VERSIONS,
} from '@monorepo/filesystem/src/taskFile/versions'

const FRONTMATTER =
  /^\uFEFF?---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*(?:\r?\n|$)/

// Reads a task file: splits it into frontmatter and body, parses the
// frontmatter as YAML, checks it with the schema of the version it declares,
// then migrates it to the latest version. The error says why a file can't
// be read, in a short sentence for the dashboard.
export function parseTaskFile(text: string): Content | Error {
  const match = FRONTMATTER.exec(text)
  if (!match) return new Error('Missing frontmatter')

  let frontmatter: unknown
  try {
    frontmatter = parseYaml(match[1] ?? '')
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    return new Error(`Invalid frontmatter: ${reason}`)
  }
  if (!isRecord(frontmatter)) {
    return new Error('Invalid frontmatter: expected key-value pairs')
  }

  const body = text.slice(match[0].length)
  const input = { ...frontmatter, description: body }
  // Every schema is tried, oldest first. Each one's `version` is a literal,
  // so only the declared version's schema can accept the file; if it fails
  // on another field instead, that's the file's error.
  for (const schema of VERSIONS) {
    const result = schema.safeParse(input)
    if (result.success) return migrate(result.data)
    const { issues } = result.error
    const declared = issues.every((issue) => issue.path[0] !== 'version')
    if (declared && issues[0]) return new Error(issues[0].message)
  }
  return versionError(frontmatter['version'])
}

// Why no version's schema took the file's `version`.
function versionError(version: unknown): Error {
  if (version === undefined) return new Error('Missing version')
  if (typeof version !== 'number' || !Number.isInteger(version)) {
    return new Error(`Invalid version: ${JSON.stringify(version)}`)
  }
  return new Error(`Unknown version: ${String(version)}`)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
