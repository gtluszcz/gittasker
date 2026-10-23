import { describe, expect, it } from 'vitest'
import {
  type ContentVersion,
  type Format,
  type GenericContent,
  migrate,
  type Migrations,
  parseContent,
  parseRaw,
  parseWith,
} from '@monorepo/filesystem/src/content'

function expectError(result: GenericContent | Error, message: string | RegExp) {
  expect(result).toBeInstanceOf(Error)
  expect((result as Error).message).toMatch(message)
}

describe('parseContent', () => {
  it('parses a task, keeping the whole body as the description', () => {
    const text = [
      '---',
      'title: Parse task files',
      'version: 1',
      '---',
      '',
      'Do the thing.',
      '',
      '## Report',
      '',
      'Done.',
      '',
    ].join('\n')

    expect(parseContent(text)).toEqual({
      title: 'Parse task files',
      version: 1,
      description: 'Do the thing.\n\n## Report\n\nDone.',
    })
  })

  it('parses an empty body', () => {
    expect(parseContent('---\ntitle: A\nversion: 1\n---')).toEqual({
      title: 'A',
      version: 1,
      description: '',
    })
  })

  it('accepts CRLF line endings and a byte order mark', () => {
    const text = '\uFEFF---\r\ntitle: A\r\nversion: 1\r\n---\r\nBody\r\n'

    expect(parseContent(text)).toEqual({
      title: 'A',
      version: 1,
      description: 'Body',
    })
  })

  it('fails without frontmatter', () => {
    expectError(parseContent('Just text'), 'Missing frontmatter')
    expectError(parseContent(''), 'Missing frontmatter')
  })

  it('fails on unclosed frontmatter', () => {
    expectError(
      parseContent('---\ntitle: A\nversion: 1\n'),
      'Missing frontmatter'
    )
  })

  it('fails on invalid YAML', () => {
    expectError(
      parseContent('---\ntitle: [unclosed\nversion: 1\n---\n'),
      /^Invalid frontmatter: /
    )
  })

  it('fails when the frontmatter is not key-value pairs', () => {
    expectError(parseContent('---\n- a\n- b\n---\n'), 'Invalid frontmatter')
    expectError(parseContent('---\n---\n'), 'Invalid frontmatter')
  })

  it('fails without a version', () => {
    expectError(parseContent('---\ntitle: A\n---\n'), 'Missing version')
  })

  it('fails on a version that is not an integer', () => {
    expectError(
      parseContent('---\ntitle: A\nversion: one\n---\n'),
      'Invalid version'
    )
    expectError(
      parseContent('---\ntitle: A\nversion: 1.5\n---\n'),
      'Invalid version'
    )
  })

  it('fails on an unknown version', () => {
    expectError(
      parseContent('---\ntitle: A\nversion: 2\n---\n'),
      'Unknown version: 2'
    )
    expectError(
      parseContent('---\ntitle: A\nversion: 0\n---\n'),
      'Unknown version: 0'
    )
  })

  it('fails without a title', () => {
    expectError(parseContent('---\nversion: 1\n---\n'), 'Missing title')
    expectError(parseContent('---\ntitle:\nversion: 1\n---\n'), 'Missing title')
    expectError(
      parseContent('---\ntitle: " "\nversion: 1\n---\n'),
      'Missing title'
    )
  })

  it('fails on a title that is not text', () => {
    expectError(
      parseContent('---\ntitle: [a]\nversion: 1\n---\n'),
      'Invalid title'
    )
  })
})

// A made-up history: v1 called the title `name`, v2 kept notes in a separate
// `notes` field, v3 (the latest) folds them into the description.
type OldV1 = ContentVersion<{ version: 1; name: string; notes: string }>
type OldV2 = ContentVersion<{
  version: 2
  title: string
  description: string
  notes: string
}>
type OldV3 = ContentVersion<{ version: 3; title: string; description: string }>
type OldVersions = [OldV1, OldV2, OldV3]

const oldMigrations: Migrations<OldVersions> = [
  ({ name, notes }) => ({ version: 2, title: name, description: '', notes }),
  ({ title, description, notes }) => ({
    version: 3,
    title,
    description: `${description}\n## Notes\n${notes}`.trim(),
  }),
]

const oldFormat: Format<OldVersions> = {
  parsers: [
    (raw) => ({ version: 1, name: String(raw.frontmatter['name']), notes: '' }),
    (raw) => ({
      version: 2,
      title: String(raw.frontmatter['title']),
      description: raw.body.trim(),
      notes: String(raw.frontmatter['notes']),
    }),
    (raw) => ({
      version: 3,
      title: String(raw.frontmatter['title']),
      description: raw.body.trim(),
    }),
  ],
  migrations: oldMigrations,
}

describe('migrate', () => {
  const v1: OldV1 = { version: 1, name: 'Old task', notes: 'Half done' }

  it('migrates one version at a time up to the latest', () => {
    const migrated: OldV3 | Error = migrate<OldVersions>(v1, oldMigrations)

    expect(migrated).toEqual({
      version: 3,
      title: 'Old task',
      description: '## Notes\nHalf done',
    })
  })

  it('starts from any version', () => {
    const v2: OldV2 = {
      version: 2,
      title: 'Task',
      description: 'Definition',
      notes: 'Half done',
    }

    expect(migrate<OldVersions>(v2, oldMigrations)).toEqual({
      version: 3,
      title: 'Task',
      description: 'Definition\n## Notes\nHalf done',
    })
  })

  it('leaves the latest version as it is', () => {
    const latest: OldV3 = { version: 3, title: 'New', description: '' }

    expect(migrate<OldVersions>(latest, oldMigrations)).toBe(latest)
  })

  it('fails on an unknown version', () => {
    const future = { version: 4 } as unknown as OldV3

    expect(migrate<OldVersions>(future, oldMigrations)).toEqual(
      new Error('Unknown version: 4')
    )
  })

  it('fails when a migration throws', () => {
    const failing: Migrations<OldVersions> = [
      () => {
        throw new Error('boom')
      },
      oldMigrations[1],
    ]

    expect(migrate<OldVersions>(v1, failing)).toEqual(
      new Error('Migration from version 1 failed: boom')
    )
  })

  it('fails when a migration produces the wrong version', () => {
    const skipping = [
      () => ({ version: 3 }),
      oldMigrations[1],
    ] as unknown as Migrations<OldVersions>

    expect(migrate<OldVersions>(v1, skipping)).toEqual(
      new Error('Migration from version 1 produced version 3')
    )
  })

  it('does not change its input', () => {
    const copy = structuredClone(v1)
    migrate<OldVersions>(v1, oldMigrations)

    expect(v1).toEqual(copy)
  })

  it('needs one migration per step', () => {
    // @ts-expect-error: the step from v2 to v3 is missing
    const missing: Migrations<OldVersions> = [oldMigrations[0]]
    // @ts-expect-error: the first step must produce v2
    const wrong: Migrations<OldVersions> = [oldMigrations[1], oldMigrations[1]]

    expect([missing, wrong]).toHaveLength(2)
  })
})

describe('parseWith', () => {
  it('parses each version with its own parser, then migrates it', () => {
    const v1 = '---\nversion: 1\nname: Old task\n---\nIgnored\n'
    const v2 = '---\nversion: 2\ntitle: T\nnotes: N\n---\nBody\n'

    expect(parseWith(v1, oldFormat)).toEqual({
      version: 3,
      title: 'Old task',
      description: '## Notes',
    })
    expect(parseWith(v2, oldFormat)).toEqual({
      version: 3,
      title: 'T',
      description: 'Body\n## Notes\nN',
    })
  })

  it('fails on a version it has no parser for', () => {
    expectError(
      parseWith('---\nversion: 4\n---\n', oldFormat),
      'Unknown version: 4'
    )
  })

  it("returns a parser's error", () => {
    const [, parseV2, parseV3] = oldFormat.parsers
    const format: Format<OldVersions> = {
      ...oldFormat,
      parsers: [() => new Error('Bad v1'), parseV2, parseV3],
    }

    expectError(parseWith('---\nversion: 1\n---\n', format), 'Bad v1')
  })
})

describe('parseRaw', () => {
  it('keeps the body exactly as written', () => {
    expect(parseRaw('---\nversion: 1\n---\n\n  Body\n')).toEqual({
      version: 1,
      frontmatter: { version: 1 },
      body: '\n  Body\n',
    })
  })
})
