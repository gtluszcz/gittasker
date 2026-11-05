import { parse as parseYaml } from 'yaml'

// What every task file format version has in common.
export type GenericContent = { version: number }

// Declares a format version's type, rejecting one that doesn't conform to
// `GenericContent`.
export type ContentVersion<T extends GenericContent> = T

// Format version 1.
export type ContentV1 = ContentVersion<{
  version: 1
  title: string
  // The whole Markdown body after the frontmatter, trimmed
  description: string
}>

// Where a task stands, from not planned yet to done, or `cancelled` if it
// won't be done.
//
// `cancelled` was added to version 2 after the version shipped, without a new
// version: a one-off decision by the user. It's not a general rule: any other
// format change, including widening this list again, needs a new version
// unless the user explicitly decides otherwise (see `Versions`).
export const STATUSES = [
  'backlog',
  'to_do',
  'in_progress',
  'finished',
  'cancelled',
] as const
export type Status = (typeof STATUSES)[number]

// Format version 2: adds the task's status.
export type ContentV2 = ContentVersion<{
  version: 2
  title: string
  status: Status
  // The whole Markdown body after the frontmatter, trimmed
  description: string
}>

// Format version 3: adds when the file was last edited, so the latest copy
// of a task can be told apart from a fresh checkout of an old one.
export type ContentV3 = ContentVersion<{
  version: 3
  title: string
  status: Status
  // When the file was last edited, as `new Date().toISOString()` gives it
  // (UTC, milliseconds, `Z`). Written by whoever edits the file. Tasks
  // migrated from older versions get `VERSION_3_INTRODUCED_AT`.
  updatedAt: string
  // The whole Markdown body after the frontmatter, trimmed
  description: string
}>

// Format version 4: adds what an agent needs to know about a task without
// reading its body: a summary, the packages it touches, connected tasks and
// its pull request.
export type ContentV4 = ContentVersion<{
  version: 4
  title: string
  status: Status
  // As in version 3.
  updatedAt: string
  // One or two sentences: the goal while the task is open, what came out of
  // it (or why it was dropped) once it's closed. Kept current by the agent
  // working on it. Empty for tasks migrated from older versions.
  summary: string
  // The packages the task touches (`web`, `server`, …), by convention; any
  // text is accepted, so a new package needs no new version. Optional in
  // the file: `[]` when left out.
  areas: string[]
  // Ids of connected tasks (followed up on, replaced, depended on); the
  // summary says how. Optional in the file: `[]` when left out.
  related: string[]
  // The GitHub pull request number, or `null` while there's none (also
  // when left out of the file).
  pr: number | null
  // The whole Markdown body after the frontmatter, trimmed
  description: string
}>

// What kind of work a task is:
// - `feature`: adds or changes what the product does;
// - `fix`: corrects something that's wrong;
// - `chore`: work on tooling, docs, dependencies, agent skills or the repo
//   that doesn't change what the product does.
export const TYPES = ['feature', 'chore', 'fix'] as const
export type Type = (typeof TYPES)[number]

// Format version 5: adds what kind of work the task is.
export type ContentV5 = ContentVersion<{
  version: 5
  title: string
  status: Status
  // As in version 3.
  updatedAt: string
  // As in version 4.
  summary: string
  areas: string[]
  related: string[]
  pr: number | null
  // Required. Tasks migrated from older versions are features.
  type: Type
  // The whole Markdown body after the frontmatter, trimmed
  description: string
}>

// Format version 6: adds when the task file was created.
export type ContentV6 = ContentVersion<{
  version: 6
  title: string
  status: Status
  // As in version 3.
  updatedAt: string
  // As in version 4.
  summary: string
  areas: string[]
  related: string[]
  pr: number | null
  // As in version 5.
  type: Type
  // When the file was created, as `new Date().toISOString()` gives it (UTC,
  // milliseconds, `Z`): the file's first `updatedAt`, never changed
  // afterwards. Required. Tasks migrated from older versions get
  // `GITTASKER_FIRST_COMMIT_AT`. Not checked against `updatedAt`.
  createdAt: string
  // The whole Markdown body after the frontmatter, trimmed
  description: string
}>

// Format version 7: adds tags, the lasting parts of the product a task is
// about (`statistics`, `filters`), so work on one part can be grouped
// across features and years.
export type ContentV7 = ContentVersion<{
  version: 7
  title: string
  status: Status
  // As in version 3.
  updatedAt: string
  // As in version 4.
  summary: string
  areas: string[]
  related: string[]
  pr: number | null
  // As in version 5.
  type: Type
  // As in version 6.
  createdAt: string
  // Each one lowercase letters and digits, words joined by single hyphens
  // (`card-subtitle`, `TAG_PATTERN`), so a tag can't be spelled two ways;
  // any other tag makes the file unreadable. A repeated tag is dropped,
  // keeping the first. Which tags exist is up to each project (in use is
  // the vocabulary). Optional in the file: `[]` when left out, and for
  // tasks migrated from older versions.
  tags: string[]
  // The whole Markdown body after the frontmatter, trimmed
  description: string
}>

// Format version 8: adds the tasks that must be finished before this one
// can be worked on, so chains of tasks that depend on each other are
// recorded in the frontmatter, not only in prose.
export type ContentV8 = ContentVersion<{
  version: 8
  title: string
  status: Status
  // As in version 3.
  updatedAt: string
  // As in version 4.
  summary: string
  areas: string[]
  // Loosely coupled tasks worth reading while working on this one. An id
  // may be in both `related` and `blockedBy`.
  related: string[]
  pr: number | null
  // As in version 5.
  type: Type
  // As in version 6.
  createdAt: string
  // As in version 7.
  tags: string[]
  // Ids of the tasks that must be `finished` before this one can be worked
  // on; a chain is each task blocked by the one before. Required: `[]` for
  // a task with no blockers, and for tasks migrated from older versions.
  // Each one looks like a task id (`TASK_ID_PATTERN`); any other entry
  // makes the file unreadable. A repeated id is dropped, keeping the
  // first. Whether the ids exist, or form a cycle, isn't checked: one file
  // can't know.
  blockedBy: string[]
  // The whole Markdown body after the frontmatter, trimmed
  description: string
}>

// Every format version, oldest first: element `n - 1` has `version: n`. To
// add a version, add its type here, its parser to `PARSERS` and the migration
// from the previous version to `MIGRATIONS`; the compiler flags a missing one.
// Only the user decides to change the format. Changes go in a new version;
// the one exception so far is `cancelled`, added to version 2's `STATUSES` by
// the user's one-off decision.
export type Versions = [
  ContentV1,
  ContentV2,
  ContentV3,
  ContentV4,
  ContentV5,
  ContentV6,
  ContentV7,
  ContentV8,
]

// A task file in the latest format version, parsed.
export type Content = Latest<Versions>

// A task file as found on disk, before parsing: the frontmatter fields and the
// raw body. Only the version has been read.
export type RawContent = {
  version: number
  frontmatter: Record<string, unknown>
  body: string
}

// The latest version of a list of versions.
export type Latest<Vs extends readonly GenericContent[]> = Vs extends readonly [
  ...unknown[],
  infer Last extends GenericContent,
]
  ? Last
  : never

// One parser per version: validates raw content as that version's type.
export type Parsers<Vs extends readonly GenericContent[]> = {
  [K in keyof Vs]: (raw: RawContent) => Vs[K] | Error
}

// One migration per step, oldest first: element `n - 1` upgrades version `n`
// to `n + 1`.
export type Migrations<Vs extends readonly GenericContent[]> =
  Vs extends readonly [
    infer From,
    infer To extends GenericContent,
    ...infer Rest extends GenericContent[],
  ]
    ? [(content: From) => To, ...Migrations<[To, ...Rest]>]
    : []

// Everything needed to read a list of versions.
export type Format<Vs extends readonly GenericContent[]> = {
  parsers: Parsers<Vs>
  migrations: Migrations<Vs>
}

export function parseV1(raw: RawContent): ContentV1 | Error {
  const title = parseTitle(raw.frontmatter['title'])
  if (title instanceof Error) return title

  return { version: 1, title, description: raw.body.trim() }
}

export function parseV2(raw: RawContent): ContentV2 | Error {
  const title = parseTitle(raw.frontmatter['title'])
  if (title instanceof Error) return title
  const status = parseStatus(raw.frontmatter['status'])
  if (status instanceof Error) return status

  return { version: 2, title, status, description: raw.body.trim() }
}

export function parseV3(raw: RawContent): ContentV3 | Error {
  const title = parseTitle(raw.frontmatter['title'])
  if (title instanceof Error) return title
  const status = parseStatus(raw.frontmatter['status'])
  if (status instanceof Error) return status
  const updatedAt = parseUpdatedAt(raw.frontmatter['updatedAt'])
  if (updatedAt instanceof Error) return updatedAt

  return { version: 3, title, status, updatedAt, description: raw.body.trim() }
}

export function parseV4(raw: RawContent): ContentV4 | Error {
  const title = parseTitle(raw.frontmatter['title'])
  if (title instanceof Error) return title
  const status = parseStatus(raw.frontmatter['status'])
  if (status instanceof Error) return status
  const updatedAt = parseUpdatedAt(raw.frontmatter['updatedAt'])
  if (updatedAt instanceof Error) return updatedAt
  const summary = parseSummary(raw.frontmatter['summary'])
  if (summary instanceof Error) return summary
  const areas = parseTextList('areas', raw.frontmatter['areas'])
  if (areas instanceof Error) return areas
  const related = parseTextList('related', raw.frontmatter['related'])
  if (related instanceof Error) return related
  const pr = parsePr(raw.frontmatter['pr'])
  if (pr instanceof Error) return pr

  return {
    version: 4,
    title,
    status,
    updatedAt,
    summary,
    areas,
    related,
    pr,
    description: raw.body.trim(),
  }
}

export function parseV5(raw: RawContent): ContentV5 | Error {
  const title = parseTitle(raw.frontmatter['title'])
  if (title instanceof Error) return title
  const status = parseStatus(raw.frontmatter['status'])
  if (status instanceof Error) return status
  const updatedAt = parseUpdatedAt(raw.frontmatter['updatedAt'])
  if (updatedAt instanceof Error) return updatedAt
  const summary = parseSummary(raw.frontmatter['summary'])
  if (summary instanceof Error) return summary
  const areas = parseTextList('areas', raw.frontmatter['areas'])
  if (areas instanceof Error) return areas
  const related = parseTextList('related', raw.frontmatter['related'])
  if (related instanceof Error) return related
  const pr = parsePr(raw.frontmatter['pr'])
  if (pr instanceof Error) return pr
  const type = parseType(raw.frontmatter['type'])
  if (type instanceof Error) return type

  return {
    version: 5,
    title,
    status,
    updatedAt,
    summary,
    areas,
    related,
    pr,
    type,
    description: raw.body.trim(),
  }
}

export function parseV6(raw: RawContent): ContentV6 | Error {
  const v5 = parseV5(raw)
  if (v5 instanceof Error) return v5
  const createdAt = parseTime('createdAt', raw.frontmatter['createdAt'])
  if (createdAt instanceof Error) return createdAt

  return { ...v5, version: 6, createdAt }
}

export function parseV7(raw: RawContent): ContentV7 | Error {
  const v6 = parseV6(raw)
  if (v6 instanceof Error) return v6
  const tags = parseTags(raw.frontmatter['tags'])
  if (tags instanceof Error) return tags

  return { ...v6, version: 7, tags }
}

export function parseV8(raw: RawContent): ContentV8 | Error {
  const v7 = parseV7(raw)
  if (v7 instanceof Error) return v7
  const blockedBy = parseBlockedBy(raw.frontmatter['blockedBy'])
  if (blockedBy instanceof Error) return blockedBy

  return { ...v7, version: 8, blockedBy }
}

// Version 1 had no status. Tasks written before version 2 are treated as done.
export function migrateV1(content: ContentV1): ContentV2 {
  return {
    version: 2,
    title: content.title,
    status: 'finished',
    description: content.description,
  }
}

// The moment format version 3 was introduced, chosen by the user. Version 1
// and 2 files didn't record when they were edited, so they migrate with this
// time: every real version 3 edit is later, so an upgraded copy of a task
// always counts as newer than a version 2 copy of it. A fixed value keeps
// the migration pure.
export const VERSION_3_INTRODUCED_AT = '2026-10-25T09:59:31.862Z'

// Version 2 had no `updatedAt`; it gets `VERSION_3_INTRODUCED_AT`.
export function migrateV2(content: ContentV2): ContentV3 {
  return {
    version: 3,
    title: content.title,
    status: content.status,
    updatedAt: VERSION_3_INTRODUCED_AT,
    description: content.description,
  }
}

// Version 3 had none of the fields for agents; the task's body still holds
// the same information.
export function migrateV3(content: ContentV3): ContentV4 {
  return {
    version: 4,
    title: content.title,
    status: content.status,
    updatedAt: content.updatedAt,
    summary: '',
    areas: [],
    related: [],
    pr: null,
    description: content.description,
  }
}

// Version 4 had no type: every task written before version 5 is a feature.
export function migrateV4(content: ContentV4): ContentV5 {
  return {
    version: 5,
    title: content.title,
    status: content.status,
    updatedAt: content.updatedAt,
    summary: content.summary,
    areas: content.areas,
    related: content.related,
    pr: content.pr,
    type: 'feature',
    description: content.description,
  }
}

// When gittasker's first commit ("Init repository", d70af68) was made,
// chosen by the user. Files before version 6 didn't record when they were
// created, so they migrate with this time: no task is older than the repo.
// A fixed value keeps the migration pure (it's never read from git).
export const GITTASKER_FIRST_COMMIT_AT = '2025-11-20T09:19:47.000Z'

// Version 5 had no `createdAt`; it gets `GITTASKER_FIRST_COMMIT_AT`.
export function migrateV5(content: ContentV5): ContentV6 {
  return {
    version: 6,
    title: content.title,
    status: content.status,
    updatedAt: content.updatedAt,
    summary: content.summary,
    areas: content.areas,
    related: content.related,
    pr: content.pr,
    type: content.type,
    createdAt: GITTASKER_FIRST_COMMIT_AT,
    description: content.description,
  }
}

// Version 6 had no tags.
export function migrateV6(content: ContentV6): ContentV7 {
  return {
    version: 7,
    title: content.title,
    status: content.status,
    updatedAt: content.updatedAt,
    summary: content.summary,
    areas: content.areas,
    related: content.related,
    pr: content.pr,
    type: content.type,
    createdAt: content.createdAt,
    tags: [],
    description: content.description,
  }
}

// Version 7 had no blockers.
export function migrateV7(content: ContentV7): ContentV8 {
  return {
    version: 8,
    title: content.title,
    status: content.status,
    updatedAt: content.updatedAt,
    summary: content.summary,
    areas: content.areas,
    related: content.related,
    pr: content.pr,
    type: content.type,
    createdAt: content.createdAt,
    tags: content.tags,
    blockedBy: [],
    description: content.description,
  }
}

export const PARSERS: Parsers<Versions> = [
  parseV1,
  parseV2,
  parseV3,
  parseV4,
  parseV5,
  parseV6,
  parseV7,
  parseV8,
]
export const MIGRATIONS: Migrations<Versions> = [
  migrateV1,
  migrateV2,
  migrateV3,
  migrateV4,
  migrateV5,
  migrateV6,
  migrateV7,
]
export const FORMAT: Format<Versions> = {
  parsers: PARSERS,
  migrations: MIGRATIONS,
}

const FRONTMATTER =
  /^\uFEFF?---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*(?:\r?\n|$)/

export function parseContent(text: string): Content | Error {
  return parseWith(text, FORMAT)
}

// Reads the file, parses it as the version it declares, then migrates it to
// the latest version of `format`.
export function parseWith<Vs extends readonly GenericContent[]>(
  text: string,
  format: Format<Vs>
): Latest<Vs> | Error {
  const raw = parseRaw(text)
  if (raw instanceof Error) return raw

  // Erased at runtime: the parsers are a plain list of functions.
  const parsers = format.parsers as readonly ((
    raw: RawContent
  ) => GenericContent | Error)[]
  const parse = raw.version >= 1 ? parsers[raw.version - 1] : undefined
  if (!parse) return new Error(`Unknown version: ${String(raw.version)}`)

  const content = parse(raw)
  if (content instanceof Error) return content
  return migrate<Vs>(content as Vs[number], format.migrations)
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

// Runs the migrations one version at a time up to the latest. Pure: the file
// on disk is never touched.
export function migrate<Vs extends readonly GenericContent[]>(
  content: Vs[number],
  migrations: Migrations<Vs>
): Latest<Vs> | Error {
  // Erased at runtime: the migrations are a plain list of functions.
  const steps = migrations as readonly ((
    content: GenericContent
  ) => GenericContent)[]
  const latest = steps.length + 1
  if (content.version > latest || content.version < 1) {
    return new Error(`Unknown version: ${String(content.version)}`)
  }

  let current: GenericContent = content
  while (current.version < latest) {
    const from = current.version
    const step = steps[from - 1]
    if (!step) return new Error(`Unknown version: ${String(from)}`)
    try {
      current = step(current)
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      return new Error(
        `Migration from version ${String(from)} failed: ${reason}`
      )
    }
    // The types rule this out, but a cast or a plain-JS caller could not.
    if (current.version !== from + 1) {
      return new Error(
        `Migration from version ${String(from)} produced version ${String(current.version)}`
      )
    }
  }
  return current as Latest<Vs>
}

function parseTitle(title: unknown): string | Error {
  if (title === undefined || title === null) return new Error('Missing title')
  if (typeof title !== 'string') return new Error('Invalid title: not text')
  if (title.trim() === '') return new Error('Missing title')
  return title.trim()
}

function parseStatus(status: unknown): Status | Error {
  if (status === undefined || status === null) {
    return new Error('Missing status')
  }
  if (!isStatus(status)) {
    return new Error(`Invalid status: ${JSON.stringify(status)}`)
  }
  return status
}

function parseType(type: unknown): Type | Error {
  if (type === undefined || type === null) return new Error('Missing type')
  if (!isType(type)) return new Error(`Invalid type: ${JSON.stringify(type)}`)
  return type
}

// Required in version 3.
function parseUpdatedAt(updatedAt: unknown): string | Error {
  return parseTime('updatedAt', updatedAt)
}

// A required time (`updatedAt`, `createdAt`): exactly what
// `new Date().toISOString()` gives, so the text and the time it stands for
// can't disagree.
function parseTime(name: string, time: unknown): string | Error {
  if (time === undefined || time === null) return new Error(`Missing ${name}`)
  if (typeof time !== 'string' || !isIsoTime(time)) {
    return new Error(
      `Invalid ${name}: ${JSON.stringify(time)} (expected e.g. 2026-10-25T10:42:07.123Z)`
    )
  }
  return time
}

function parseSummary(summary: unknown): string | Error {
  if (summary === undefined || summary === null) {
    return new Error('Missing summary')
  }
  if (typeof summary !== 'string') return new Error('Invalid summary: not text')
  if (summary.trim() === '') return new Error('Missing summary')
  return summary.trim()
}

// A list of non-empty texts, e.g. `[web, server]`; `[]` when left out.
function parseTextList(name: string, list: unknown): string[] | Error {
  if (list === undefined || list === null) return []
  if (!Array.isArray(list)) return new Error(`Invalid ${name}: not a list`)
  const items: string[] = []
  for (const item of list) {
    if (typeof item !== 'string' || item.trim() === '') {
      return new Error(
        `Invalid ${name}: ${JSON.stringify(item)} is not a non-empty text`
      )
    }
    items.push(item.trim())
  }
  return items
}

// A tag (version 7): lowercase letters and digits, words joined by single
// hyphens, e.g. `statistics` or `card-subtitle`.
export const TAG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

// A list of tags, e.g. `[statistics, card-subtitle]`; `[]` when left out.
// A repeated tag is dropped, keeping the first.
function parseTags(list: unknown): string[] | Error {
  if (list === undefined || list === null) return []
  if (!Array.isArray(list)) return new Error('Invalid tags: not a list')
  const tags: string[] = []
  for (const tag of list) {
    if (typeof tag !== 'string' || !TAG_PATTERN.test(tag)) {
      return new Error(
        `Invalid tags: ${JSON.stringify(tag)} (expected lowercase letters, digits and hyphens, e.g. card-subtitle)`
      )
    }
    if (!tags.includes(tag)) tags.push(tag)
  }
  return tags
}

// A task id (version 8's `blockedBy`): letters, digits, `_` and `-`, so
// nanoids (`jBf6xnMJ9tkm9W09dcyTI`) and names like `task_001` fit, while a
// file name (`….md`), a path or a title doesn't.
export const TASK_ID_PATTERN = /^[A-Za-z0-9_-]+$/

// A required list of task ids, e.g. `[jBf6xnMJ9tkm9W09dcyTI]` or `[]`. A
// repeated id is dropped, keeping the first.
function parseBlockedBy(list: unknown): string[] | Error {
  if (list === undefined || list === null) {
    return new Error('Missing blockedBy (write blockedBy: [] for no blockers)')
  }
  if (!Array.isArray(list)) return new Error('Invalid blockedBy: not a list')
  const ids: string[] = []
  for (const id of list) {
    if (typeof id !== 'string' || !TASK_ID_PATTERN.test(id)) {
      return new Error(
        `Invalid blockedBy: ${JSON.stringify(id)} (expected a task id, e.g. jBf6xnMJ9tkm9W09dcyTI)`
      )
    }
    if (!ids.includes(id)) ids.push(id)
  }
  return ids
}

// A positive whole number, or `null` when left out.
function parsePr(pr: unknown): number | null | Error {
  if (pr === undefined || pr === null) return null
  if (typeof pr !== 'number' || !Number.isInteger(pr) || pr < 1) {
    return new Error(`Invalid pr: ${JSON.stringify(pr)} (expected e.g. 16)`)
  }
  return pr
}

function isIsoTime(text: string): boolean {
  const time = new Date(text)
  return !Number.isNaN(time.getTime()) && time.toISOString() === text
}

function isStatus(value: unknown): value is Status {
  return (STATUSES as readonly unknown[]).includes(value)
}

function isType(value: unknown): value is Type {
  return (TYPES as readonly unknown[]).includes(value)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
