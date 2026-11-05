import { z } from 'zod'

// The fields of a task file, shared by the version schemas (`versions.ts`).
// A field is here when its form hasn't changed since the version that added
// it. A version that changes a field's form declares the new form inline in
// its own schema instead.
//
// Each field's error messages are what the dashboard shows for a file that
// breaks the field's rule: short, naming the field and the problem.

// Where a task stands, from not planned yet to done, or `cancelled` if it
// won't be done.
//
// `cancelled` was added to version 2 after the version shipped, without a new
// version: a one-off decision by the user. It's not a general rule: any other
// format change, including widening this list again, needs a new version
// unless the user explicitly decides otherwise.
export const STATUSES = [
  'backlog',
  'to_do',
  'in_progress',
  'finished',
  'cancelled',
] as const

// What kind of work a task is:
// - `feature`: adds or changes what the product does;
// - `fix`: corrects something that's wrong;
// - `chore`: work on tooling, docs, dependencies, agent skills or the repo
//   that doesn't change what the product does.
export const TYPES = ['feature', 'chore', 'fix'] as const

// A tag: lowercase letters and digits, words joined by single hyphens, e.g.
// `statistics` or `card-subtitle`, so a tag can't be spelled two ways.
export const TAG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

// A task id: letters, digits, `_` and `-`, so nanoids
// (`jBf6xnMJ9tkm9W09dcyTI`) and names like `task_001` fit, while a file name
// (`….md`), a path or a title doesn't.
export const TASK_ID_PATTERN = /^[A-Za-z0-9_-]+$/

// Since version 1, required: one line of text, trimmed.
export const title = requiredText('title')

// The whole Markdown body after the frontmatter, trimmed. Not a frontmatter
// field: `parseTaskFile` passes the body in under this name.
export const description = z.string().trim()

// Since version 2, required.
export const status = z.enum(STATUSES, {
  error: message(
    (value) => `Invalid status: ${JSON.stringify(value)}`,
    'Missing status'
  ),
})

// Since version 3, required: when the file was last edited, written by
// whoever edits it. Tasks migrated from older versions get
// `VERSION_3_INTRODUCED_AT`.
export const updatedAt = time('updatedAt')

// Since version 4, required: one or two sentences, the goal while the task
// is open, what came out of it (or why it was dropped) once it's closed.
// Tasks migrated from older versions have an empty one.
export const summary = requiredText('summary')

// Since version 4, optional: the packages the task touches (`web`, `server`,
// …), by convention; any text is accepted, so a new package needs no new
// version. `[]` when left out.
export const areas = textList('areas')

// Since version 4, optional: ids of loosely coupled tasks worth reading
// while working on this one; the summary says how they're connected. `[]`
// when left out. An id may be in both `related` and `blockedBy`.
export const related = textList('related')

// Since version 4, optional: the GitHub pull request number, a positive
// whole number, or `null` while there's none.
const invalidPr = message(
  (value) => `Invalid pr: ${JSON.stringify(value)} (expected e.g. 16)`
)
export const pr = z
  .number({ error: invalidPr })
  .refine((number) => Number.isInteger(number) && number >= 1, {
    error: invalidPr,
  })
  .nullish()
  .transform((number) => number ?? null)

// Since version 5, required. Tasks migrated from older versions are
// features.
export const type = z.enum(TYPES, {
  error: message(
    (value) => `Invalid type: ${JSON.stringify(value)}`,
    'Missing type'
  ),
})

// Since version 6, required: when the file was created, its first
// `updatedAt`, never changed afterwards. Not checked against `updatedAt`.
// Tasks migrated from older versions get `GITTASKER_FIRST_COMMIT_AT`.
export const createdAt = time('createdAt')

// Since version 7, optional: the lasting parts of the product a task is
// about (`statistics`, `card-subtitle`), each matching `TAG_PATTERN`. A
// repeated tag is dropped, keeping the first. Which tags exist is up to each
// project. `[]` when left out.
export const tags = z
  .array(
    matching(
      TAG_PATTERN,
      message(
        (value) =>
          `Invalid tags: ${JSON.stringify(value)} (expected lowercase letters, digits and hyphens, e.g. card-subtitle)`
      )
    ),
    { error: 'Invalid tags: not a list' }
  )
  .nullish()
  .transform((list) => unique(list ?? []))

// Since version 8, required (`[]` for none): ids of the tasks that must be
// `finished` before this one can be worked on, each matching
// `TASK_ID_PATTERN`. A repeated id is dropped, keeping the first. Whether the
// ids exist, or form a cycle, isn't checked: one file can't know.
export const blockedBy = z
  .array(
    matching(
      TASK_ID_PATTERN,
      message(
        (value) =>
          `Invalid blockedBy: ${JSON.stringify(value)} (expected a task id, e.g. jBf6xnMJ9tkm9W09dcyTI)`
      )
    ),
    {
      error: message(
        () => 'Invalid blockedBy: not a list',
        'Missing blockedBy (write blockedBy: [] for no blockers)'
      ),
    }
  )
  .transform(unique)

// A required text, trimmed; blank counts as missing.
function requiredText(name: string) {
  return z
    .string({
      error: message(() => `Invalid ${name}: not text`, `Missing ${name}`),
    })
    .trim()
    .min(1, { error: `Missing ${name}` })
}

// A required time, exactly as `new Date().toISOString()` gives it (UTC,
// milliseconds, `Z`), so the text and the time it stands for can't disagree.
function time(name: string) {
  const error = message(
    (value) =>
      `Invalid ${name}: ${JSON.stringify(value)} (expected e.g. 2026-10-25T10:42:07.123Z)`,
    `Missing ${name}`
  )
  return z.string({ error }).refine(isIsoTime, { error })
}

// An optional list of non-empty texts, each trimmed, e.g. `[web, server]`;
// `[]` when left out.
function textList(name: string) {
  const error = message(
    (value) =>
      `Invalid ${name}: ${JSON.stringify(value)} is not a non-empty text`
  )
  const item = z
    .string({ error })
    .refine((text) => text.trim() !== '', { error })
    .transform((text) => text.trim())
  return z
    .array(item, { error: `Invalid ${name}: not a list` })
    .nullish()
    .transform((list) => list ?? [])
}

// A text matching `pattern`; `error` gives the message for anything else.
function matching(pattern: RegExp, error: ErrorMessage) {
  return z.string({ error }).regex(pattern, { error })
}

// Gives zod the error message for the value that broke a rule.
type ErrorMessage = (issue: { input?: unknown }) => string

// The error message `invalid(value)`, or, if given, `missing` for a value
// that's left out (or written empty, which YAML reads as `null`).
function message(
  invalid: (value: unknown) => string,
  missing?: string
): ErrorMessage {
  return ({ input }) =>
    missing !== undefined && (input === undefined || input === null)
      ? missing
      : invalid(input)
}

function isIsoTime(text: string): boolean {
  const time = new Date(text)
  return !Number.isNaN(time.getTime()) && time.toISOString() === text
}

// The list without repeats, keeping the first of each.
function unique(list: string[]): string[] {
  return [...new Set(list)]
}
