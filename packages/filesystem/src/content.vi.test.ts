import { describe, expect, it } from 'vitest'
import {
  type Content,
  migrate,
  type Migrations,
  parseContent,
  parseRaw,
  type RawContent,
  validate,
} from '@monorepo/filesystem/src/content'

function expectError(result: Content | Error, message: string | RegExp) {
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

describe('migrate', () => {
  // A made-up history: v1 called the title `name`, v2 had no Report section
  // and kept notes in a `notes` field, v3 is the latest.
  const migrations: Migrations = {
    1: ({ frontmatter: { name, ...rest }, body }) => ({
      version: 2,
      frontmatter: { ...rest, title: name },
      body,
    }),
    2: ({ frontmatter: { notes, ...rest }, body }) => ({
      version: 3,
      frontmatter: rest,
      body: typeof notes === 'string' ? `${body}\n## Report\n${notes}` : body,
    }),
  }

  const v1: RawContent = {
    version: 1,
    frontmatter: { name: 'Old task', version: 1, notes: 'Half done' },
    body: 'Definition',
  }

  it('migrates one version at a time up to the latest', () => {
    const migrated = migrate(v1, migrations, 3)

    expect(migrated).toEqual({
      version: 3,
      frontmatter: { title: 'Old task', version: 1 },
      body: 'Definition\n## Report\nHalf done',
    })
    expect(validate(migrated as RawContent)).toEqual({
      title: 'Old task',
      version: 3,
      description: 'Definition\n## Report\nHalf done',
    })
  })

  it('leaves the latest version as it is', () => {
    const latest = { ...v1, version: 3 }

    expect(migrate(latest, migrations, 3)).toBe(latest)
  })

  it('fails on a version with no migration', () => {
    const onlySecond: Migrations = { 2: (raw) => ({ ...raw, version: 3 }) }

    expect(migrate(v1, onlySecond, 3)).toEqual(new Error('Unknown version: 1'))
  })

  it('fails when a migration throws', () => {
    const failing: Migrations = {
      1: () => {
        throw new Error('boom')
      },
    }

    expect(migrate(v1, failing, 2)).toEqual(
      new Error('Migration from version 1 failed: boom')
    )
  })

  it('fails when a migration skips a version', () => {
    const skipping: Migrations = { 1: (raw) => ({ ...raw, version: 3 }) }

    expect(migrate(v1, skipping, 3)).toBeInstanceOf(Error)
  })

  it('does not change its input', () => {
    const copy = structuredClone(v1)
    migrate(v1, migrations, 3)

    expect(v1).toEqual(copy)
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
