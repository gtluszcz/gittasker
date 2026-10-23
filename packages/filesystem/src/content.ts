import { parse as parseYaml } from 'yaml'

// A task file in the latest format version, parsed.
export type Content = {
  title: string
  version: number
  // The whole Markdown body after the frontmatter, trimmed
  description: string
}

// A task file as found on disk, before migration: the frontmatter fields (of
// any version) and the raw body.
export type RawContent = {
  version: number
  frontmatter: Record<string, unknown>
  body: string
}

// Upgrades raw content from version `n` to `n + 1`.
export type Migration = (raw: RawContent) => RawContent

// `migrations[n]` upgrades version `n` to `n + 1`.
export type Migrations = Record<number, Migration>

export const LATEST_VERSION = 1
export const MIGRATIONS: Migrations = {}

const FRONTMATTER =
  /^\uFEFF?---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*(?:\r?\n|$)/

export function parseContent(text: string): Content | Error {
  const raw = parseRaw(text)
  if (raw instanceof Error) return raw
  const migrated = migrate(raw)
  if (migrated instanceof Error) return migrated
  return validate(migrated)
}

// Splits the file into frontmatter and body, and reads the version.
export function parseRaw(text: string): RawContent | Error {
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

  const { version } = frontmatter
  if (version === undefined) return new Error('Missing version')
  if (typeof version !== 'number' || !Number.isInteger(version)) {
    return new Error(`Invalid version: ${JSON.stringify(version)}`)
  }

  return { version, frontmatter, body: text.slice(match[0].length) }
}

// Runs the migrations one version at a time up to `latest`. Pure: the file on
// disk is never touched.
export function migrate(
  raw: RawContent,
  migrations: Migrations = MIGRATIONS,
  latest: number = LATEST_VERSION
): RawContent | Error {
  if (raw.version > latest || raw.version < 1) {
    return new Error(`Unknown version: ${String(raw.version)}`)
  }

  let current = raw
  while (current.version < latest) {
    const migration = migrations[current.version]
    if (!migration) {
      return new Error(`Unknown version: ${String(current.version)}`)
    }
    const from = current.version
    try {
      current = migration(current)
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      return new Error(
        `Migration from version ${String(from)} failed: ${reason}`
      )
    }
    if (current.version !== from + 1) {
      return new Error(
        `Migration from version ${String(from)} produced version ${String(current.version)}`
      )
    }
  }
  return current
}

// Checks raw content in the latest format and builds the Content.
export function validate(raw: RawContent): Content | Error {
  const { title } = raw.frontmatter
  if (title === undefined || title === null) return new Error('Missing title')
  if (typeof title !== 'string') return new Error('Invalid title: not text')
  if (title.trim() === '') return new Error('Missing title')

  return {
    title: title.trim(),
    version: raw.version,
    description: raw.body.trim(),
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
