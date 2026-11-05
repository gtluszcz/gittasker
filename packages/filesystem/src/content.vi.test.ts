import { describe, expect, it } from 'vitest'
import {
  type ContentVersion,
  type Format,
  type GenericContent,
  GITTASKER_FIRST_COMMIT_AT,
  migrate,
  migrateV1,
  migrateV3,
  migrateV4,
  migrateV5,
  migrateV6,
  migrateV7,
  type Migrations,
  parseContent,
  parseRaw,
  parseWith,
} from '@monorepo/filesystem/src/content'

function expectError(result: GenericContent | Error, message: string | RegExp) {
  expect(result).toBeInstanceOf(Error)
  expect((result as Error).message).toMatch(message)
}

// The `createdAt` every task migrated from before version 6 gets: when the
// repo's first commit was made.
const FIRST_COMMIT_AT = '2025-11-20T09:19:47.000Z'

// What a task migrated from before version 4 has in the fields for agents,
// the type every task migrated from before version 5 gets, the `createdAt`
// of every task migrated from before version 6, the tags of every task
// migrated from before version 7 and the blockers of every task migrated
// from before version 8.
const NO_AGENT_FIELDS = {
  summary: '',
  areas: [],
  related: [],
  pr: null,
  type: 'feature',
  createdAt: FIRST_COMMIT_AT,
  tags: [],
  blockedBy: [],
}

describe('parseContent', () => {
  it('parses a version 8 task', () => {
    const text = [
      '---',
      'title: Parse task files',
      'version: 8',
      'status: finished',
      'updatedAt: 2026-10-25T10:42:07.123Z',
      'summary: Task files are parsed in filesystem.',
      'areas: [filesystem, server]',
      'related: [abc, def]',
      'pr: 16',
      'type: chore',
      'createdAt: 2026-10-20T08:01:02.003Z',
      'tags: [statistics, card-subtitle, v2]',
      'blockedBy: [jBf6xnMJ9tkm9W09dcyTI, task_001]',
      '---',
      '',
      'Do the thing.',
      '',
    ].join('\n')

    expect(parseContent(text)).toEqual({
      title: 'Parse task files',
      version: 8,
      status: 'finished',
      updatedAt: '2026-10-25T10:42:07.123Z',
      summary: 'Task files are parsed in filesystem.',
      areas: ['filesystem', 'server'],
      related: ['abc', 'def'],
      pr: 16,
      type: 'chore',
      createdAt: '2026-10-20T08:01:02.003Z',
      tags: ['statistics', 'card-subtitle', 'v2'],
      blockedBy: ['jBf6xnMJ9tkm9W09dcyTI', 'task_001'],
      description: 'Do the thing.',
    })
  })

  const v8 =
    '---\ntitle: A\nversion: 8\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: S\ntype: fix\ncreatedAt: 2026-10-20T08:01:02.003Z\n'

  it('parses a version 8 task with no blockers', () => {
    expect(parseContent(`${v8}blockedBy: []\n---\n`)).toMatchObject({
      version: 8,
      blockedBy: [],
    })
  })

  it('fails on a version 8 task without blockedBy', () => {
    const missing = 'Missing blockedBy (write blockedBy: [] for no blockers)'
    expectError(parseContent(`${v8}---\n`), missing)
    expectError(parseContent(`${v8}blockedBy:\n---\n`), missing)
  })

  it('accepts blockedBy written as a block list or quoted', () => {
    expect(
      parseContent(`${v8}blockedBy:\n  - abc\n  - "def"\n---\n`)
    ).toMatchObject({ blockedBy: ['abc', 'def'] })
  })

  it('drops a repeated blocker, keeping the first', () => {
    expect(
      parseContent(`${v8}blockedBy: [def, abc, def]\n---\n`)
    ).toMatchObject({ blockedBy: ['def', 'abc'] })
  })

  it('allows an id in both related and blockedBy', () => {
    expect(
      parseContent(`${v8}related: [abc]\nblockedBy: [abc]\n---\n`)
    ).toMatchObject({ related: ['abc'], blockedBy: ['abc'] })
  })

  it('fails on a version 8 task with a malformed blocker', () => {
    expectError(
      parseContent(`${v8}blockedBy: abc\n---\n`),
      'Invalid blockedBy: not a list'
    )
    for (const id of [
      'abc.md',
      'tasks/abc',
      'two words',
      "' abc'",
      "''",
      "'#16'",
      '16',
      'true',
      '[nested]',
      '{ id: abc }',
    ]) {
      expectError(
        parseContent(`${v8}blockedBy: [ok, ${id}]\n---\n`),
        /^Invalid blockedBy: .* \(expected a task id, e\.g\. jBf6xnMJ9tkm9W09dcyTI\)$/
      )
    }
  })

  it('checks the version 7 fields in a version 8 task', () => {
    expectError(
      parseContent(`${v8}tags: [Board]\nblockedBy: []\n---\n`),
      /^Invalid tags/
    )
    expectError(
      parseContent(
        '---\ntitle: A\nversion: 8\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: S\ntype: fix\nblockedBy: []\n---\n'
      ),
      'Missing createdAt'
    )
  })

  it('ignores blockedBy in a version 7 task', () => {
    expect(
      parseContent(
        `${v8.replace('version: 8', 'version: 7')}blockedBy: [a.md]\n---\n`
      )
    ).toMatchObject({ version: 8, blockedBy: [] })
  })

  it('parses a version 7 task with no blockers', () => {
    const text = [
      '---',
      'title: Parse task files',
      'version: 7',
      'status: finished',
      'updatedAt: 2026-10-25T10:42:07.123Z',
      'summary: Task files are parsed in filesystem.',
      'areas: [filesystem, server]',
      'related: [abc, def]',
      'pr: 16',
      'type: chore',
      'createdAt: 2026-10-20T08:01:02.003Z',
      'tags: [statistics, card-subtitle, v2]',
      '---',
      '',
      'Do the thing.',
      '',
    ].join('\n')

    expect(parseContent(text)).toEqual({
      title: 'Parse task files',
      version: 8,
      status: 'finished',
      updatedAt: '2026-10-25T10:42:07.123Z',
      summary: 'Task files are parsed in filesystem.',
      areas: ['filesystem', 'server'],
      related: ['abc', 'def'],
      pr: 16,
      type: 'chore',
      createdAt: '2026-10-20T08:01:02.003Z',
      tags: ['statistics', 'card-subtitle', 'v2'],
      blockedBy: [],
      description: 'Do the thing.',
    })
  })

  const v7 =
    '---\ntitle: A\nversion: 7\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: S\ntype: fix\ncreatedAt: 2026-10-20T08:01:02.003Z\n'

  it('reads a version 7 task without tags as having none', () => {
    expect(parseContent(`${v7}---\n`)).toMatchObject({ version: 8, tags: [] })
    expect(parseContent(`${v7}tags:\n---\n`)).toMatchObject({ tags: [] })
    expect(parseContent(`${v7}tags: []\n---\n`)).toMatchObject({ tags: [] })
  })

  it('accepts tags written as a block list or quoted', () => {
    expect(
      parseContent(`${v7}tags:\n  - statistics\n  - "board"\n---\n`)
    ).toMatchObject({ tags: ['statistics', 'board'] })
  })

  it('drops a repeated tag, keeping the first', () => {
    expect(
      parseContent(`${v7}tags: [board, statistics, board]\n---\n`)
    ).toMatchObject({ tags: ['board', 'statistics'] })
  })

  it('fails on a version 7 task with a malformed tag', () => {
    expectError(
      parseContent(`${v7}tags: board\n---\n`),
      'Invalid tags: not a list'
    )
    for (const tag of [
      'Statistics',
      'card_subtitle',
      'card subtitle',
      "' board'",
      '-board',
      'board-',
      'card--subtitle',
      'stat.istics',
      'statystyki-ł',
      "''",
      '2026',
      'true',
      '[nested]',
    ]) {
      expectError(
        parseContent(`${v7}tags: [ok, ${tag}]\n---\n`),
        /^Invalid tags: .* \(expected lowercase letters, digits and hyphens, e\.g\. card-subtitle\)$/
      )
    }
  })

  it('checks the version 6 fields in a version 7 task', () => {
    expectError(
      parseContent(
        '---\ntitle: A\nversion: 7\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: S\ntype: fix\ntags: [board]\n---\n'
      ),
      'Missing createdAt'
    )
  })

  it('ignores tags in a version 6 task', () => {
    expect(
      parseContent(
        '---\ntitle: A\nversion: 6\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: S\ntype: fix\ncreatedAt: 2026-10-20T08:01:02.003Z\ntags: [Not A Tag]\n---\n'
      )
    ).toMatchObject({ version: 8, tags: [] })
  })

  it('parses a version 6 task with no tags', () => {
    const text = [
      '---',
      'title: Parse task files',
      'version: 6',
      'status: finished',
      'updatedAt: 2026-10-25T10:42:07.123Z',
      'summary: Task files are parsed in filesystem.',
      'areas: [filesystem, server]',
      'related: [abc, def]',
      'pr: 16',
      'type: chore',
      'createdAt: 2026-10-20T08:01:02.003Z',
      '---',
      '',
      'Do the thing.',
      '',
    ].join('\n')

    expect(parseContent(text)).toEqual({
      title: 'Parse task files',
      version: 8,
      status: 'finished',
      updatedAt: '2026-10-25T10:42:07.123Z',
      summary: 'Task files are parsed in filesystem.',
      areas: ['filesystem', 'server'],
      related: ['abc', 'def'],
      pr: 16,
      type: 'chore',
      createdAt: '2026-10-20T08:01:02.003Z',
      tags: [],
      blockedBy: [],
      description: 'Do the thing.',
    })
  })

  it('does not compare createdAt with updatedAt', () => {
    expect(
      parseContent(
        '---\ntitle: A\nversion: 6\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: S\ntype: fix\ncreatedAt: 2026-12-01T00:00:00.000Z\n---\n'
      )
    ).toMatchObject({
      updatedAt: '2026-10-25T10:42:07.123Z',
      createdAt: '2026-12-01T00:00:00.000Z',
    })
  })

  it('fails on a version 6 task without a valid createdAt', () => {
    const v6 =
      '---\ntitle: A\nversion: 6\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: S\ntype: fix\n'
    expectError(parseContent(`${v6}---\n`), 'Missing createdAt')
    expectError(parseContent(`${v6}createdAt:\n---\n`), 'Missing createdAt')
    for (const createdAt of [
      '2026-10-25',
      '2026-10-25T10:42:07Z',
      '2026-10-25T10:42:07.123+00:00',
      '2026-10-25 10:42:07.123Z',
      '2026-02-30T10:42:07.123Z',
      'yesterday',
      "'2026-10-25T10:42:07.123Z '",
      '1761389000000',
      '[2026-10-25T10:42:07.123Z]',
    ]) {
      expectError(
        parseContent(`${v6}createdAt: ${createdAt}\n---\n`),
        /^Invalid createdAt: .* \(expected e\.g\. 2026-10-25T10:42:07\.123Z\)$/
      )
    }
  })

  it('accepts a quoted createdAt', () => {
    expect(
      parseContent(
        '---\ntitle: A\nversion: 6\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: S\ntype: fix\ncreatedAt: "2026-10-20T08:01:02.003Z"\n---\n'
      )
    ).toMatchObject({ version: 8, createdAt: '2026-10-20T08:01:02.003Z' })
  })

  it('checks the version 5 fields in a version 6 task', () => {
    const v6 =
      '---\ntitle: A\nversion: 6\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\ncreatedAt: 2026-10-20T08:01:02.003Z\n'
    expectError(parseContent(`${v6}summary: S\n---\n`), 'Missing type')
    expectError(parseContent(`${v6}type: fix\n---\n`), 'Missing summary')
    expectError(
      parseContent(
        '---\ntitle: A\nversion: 6\nstatus: to_do\nsummary: S\ntype: fix\ncreatedAt: 2026-10-20T08:01:02.003Z\n---\n'
      ),
      'Missing updatedAt'
    )
  })

  it('parses a version 5 task with the first commit as createdAt', () => {
    const text = [
      '---',
      'title: Parse task files',
      'version: 5',
      'status: finished',
      'updatedAt: 2026-10-25T10:42:07.123Z',
      'summary: Task files are parsed in filesystem.',
      'areas: [filesystem, server]',
      'related: [abc, def]',
      'pr: 16',
      'type: chore',
      '---',
      '',
      'Do the thing.',
      '',
    ].join('\n')

    expect(parseContent(text)).toEqual({
      title: 'Parse task files',
      version: 8,
      status: 'finished',
      updatedAt: '2026-10-25T10:42:07.123Z',
      summary: 'Task files are parsed in filesystem.',
      areas: ['filesystem', 'server'],
      related: ['abc', 'def'],
      pr: 16,
      type: 'chore',
      createdAt: FIRST_COMMIT_AT,
      tags: [],
      blockedBy: [],
      description: 'Do the thing.',
    })
  })

  it('ignores a createdAt in a version 5 task', () => {
    expect(
      parseContent(
        '---\ntitle: A\nversion: 5\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: S\ntype: fix\ncreatedAt: not a time\n---\n'
      )
    ).toMatchObject({ version: 8, createdAt: FIRST_COMMIT_AT })
  })

  it('parses each type', () => {
    const v5 =
      '---\ntitle: A\nversion: 5\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: S\n'
    for (const type of ['feature', 'chore', 'fix']) {
      expect(parseContent(`${v5}type: ${type}\n---\n`)).toMatchObject({
        version: 8,
        type,
      })
    }
  })

  it('fails on a version 5 task without a valid type', () => {
    const v5 =
      '---\ntitle: A\nversion: 5\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: S\n'
    expectError(parseContent(`${v5}---\n`), 'Missing type')
    expectError(parseContent(`${v5}type:\n---\n`), 'Missing type')
    expectError(parseContent(`${v5}type: bug\n---\n`), 'Invalid type: "bug"')
    expectError(parseContent(`${v5}type: Fix\n---\n`), 'Invalid type: "Fix"')
    expectError(parseContent(`${v5}type: [fix]\n---\n`), 'Invalid type')
  })

  it('checks the version 4 fields in a version 5 task', () => {
    expectError(
      parseContent(
        '---\ntitle: A\nversion: 5\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\ntype: fix\n---\n'
      ),
      'Missing summary'
    )
  })

  it('parses a version 4 task as a feature', () => {
    const text = [
      '---',
      'title: Parse task files',
      'version: 4',
      'status: finished',
      'updatedAt: 2026-10-25T10:42:07.123Z',
      'summary: Task files are parsed in filesystem.',
      'areas: [filesystem, server]',
      'related: [abc, def]',
      'pr: 16',
      '---',
      '',
      'Do the thing.',
      '',
    ].join('\n')

    expect(parseContent(text)).toEqual({
      title: 'Parse task files',
      version: 8,
      status: 'finished',
      updatedAt: '2026-10-25T10:42:07.123Z',
      summary: 'Task files are parsed in filesystem.',
      areas: ['filesystem', 'server'],
      related: ['abc', 'def'],
      pr: 16,
      type: 'feature',
      createdAt: FIRST_COMMIT_AT,
      tags: [],
      blockedBy: [],
      description: 'Do the thing.',
    })
  })

  it('defaults the optional version 4 fields', () => {
    expect(
      parseContent(
        '---\ntitle: A\nversion: 4\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: S\n---\n'
      )
    ).toMatchObject({ summary: 'S', areas: [], related: [], pr: null })
  })

  it('fails on a version 4 task without a summary', () => {
    const v4 =
      '---\ntitle: A\nversion: 4\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\n'
    expectError(parseContent(`${v4}---\n`), 'Missing summary')
    expectError(parseContent(`${v4}summary: " "\n---\n`), 'Missing summary')
    expectError(parseContent(`${v4}summary: [a]\n---\n`), 'Invalid summary')
  })

  it('fails on invalid version 4 lists and pr', () => {
    const v4 =
      '---\ntitle: A\nversion: 4\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: S\n'
    expectError(parseContent(`${v4}areas: web\n---\n`), 'Invalid areas')
    expectError(parseContent(`${v4}areas: [web, 1]\n---\n`), 'Invalid areas')
    expectError(parseContent(`${v4}related: ['']\n---\n`), 'Invalid related')
    expectError(parseContent(`${v4}pr: '16'\n---\n`), 'Invalid pr')
    expectError(parseContent(`${v4}pr: 0\n---\n`), 'Invalid pr')
    expectError(parseContent(`${v4}pr: 1.5\n---\n`), 'Invalid pr')
  })

  it('parses a version 3 task, keeping the whole body as the description', () => {
    const text = [
      '---',
      'title: Parse task files',
      'version: 3',
      'status: in_progress',
      'updatedAt: 2026-10-25T10:42:07.123Z',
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
      version: 8,
      status: 'in_progress',
      updatedAt: '2026-10-25T10:42:07.123Z',
      ...NO_AGENT_FIELDS,
      description: 'Do the thing.\n\n## Report\n\nDone.',
    })
  })

  it('parses each status', () => {
    for (const status of [
      'backlog',
      'to_do',
      'in_progress',
      'finished',
      'cancelled',
    ]) {
      expect(
        parseContent(`---\ntitle: A\nversion: 2\nstatus: ${status}\n---\n`)
      ).toEqual({
        title: 'A',
        version: 8,
        status,
        updatedAt: '2026-10-25T09:59:31.862Z',
        ...NO_AGENT_FIELDS,
        description: '',
      })
    }
  })

  it('migrates a version 1 task to version 8 as a finished feature', () => {
    expect(parseContent('---\ntitle: A\nversion: 1\n---\nBody\n')).toEqual({
      title: 'A',
      version: 8,
      status: 'finished',
      updatedAt: '2026-10-25T09:59:31.862Z',
      ...NO_AGENT_FIELDS,
      description: 'Body',
    })
  })

  it('ignores a status in a version 1 task', () => {
    expect(
      parseContent('---\ntitle: A\nversion: 1\nstatus: to_do\n---\n')
    ).toMatchObject({
      version: 8,
      status: 'finished',
      updatedAt: '2026-10-25T09:59:31.862Z',
    })
  })

  it('parses an empty body', () => {
    expect(parseContent('---\ntitle: A\nversion: 1\n---')).toEqual({
      title: 'A',
      version: 8,
      status: 'finished',
      updatedAt: '2026-10-25T09:59:31.862Z',
      ...NO_AGENT_FIELDS,
      description: '',
    })
  })

  it('accepts CRLF line endings and a byte order mark', () => {
    const text = '\uFEFF---\r\ntitle: A\r\nversion: 1\r\n---\r\nBody\r\n'

    expect(parseContent(text)).toEqual({
      title: 'A',
      version: 8,
      status: 'finished',
      updatedAt: '2026-10-25T09:59:31.862Z',
      ...NO_AGENT_FIELDS,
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
      parseContent('---\ntitle: A\nversion: 9\n---\n'),
      'Unknown version: 9'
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

  it('fails on a version 2 task without a title', () => {
    expectError(
      parseContent('---\nversion: 2\nstatus: to_do\n---\n'),
      'Missing title'
    )
  })

  it('fails on a version 2 task without a status', () => {
    expectError(
      parseContent('---\ntitle: A\nversion: 2\n---\n'),
      'Missing status'
    )
    expectError(
      parseContent('---\ntitle: A\nversion: 2\nstatus:\n---\n'),
      'Missing status'
    )
  })

  it('fails on an unknown status', () => {
    expectError(
      parseContent('---\ntitle: A\nversion: 2\nstatus: done\n---\n'),
      'Invalid status: "done"'
    )
    expectError(
      parseContent('---\ntitle: A\nversion: 2\nstatus: 1\n---\n'),
      'Invalid status: 1'
    )
    expectError(
      parseContent('---\ntitle: A\nversion: 2\nstatus: To_Do\n---\n'),
      'Invalid status'
    )
  })
})

describe('migrateV1', () => {
  it('keeps the title and description and marks the task finished', () => {
    expect(
      migrateV1({ version: 1, title: 'Old', description: 'Definition' })
    ).toEqual({
      version: 2,
      title: 'Old',
      status: 'finished',
      description: 'Definition',
    })
  })
})

describe('migrateV7', () => {
  it('keeps every field and gives the task no blockers', () => {
    expect(
      migrateV7({
        version: 7,
        title: 'Old',
        status: 'to_do',
        updatedAt: '2026-10-25T10:42:07.123Z',
        summary: 'S',
        areas: ['web'],
        related: ['abc'],
        pr: 16,
        type: 'fix',
        createdAt: '2026-10-20T08:01:02.003Z',
        tags: ['board'],
        description: 'Definition',
      })
    ).toEqual({
      version: 8,
      title: 'Old',
      status: 'to_do',
      updatedAt: '2026-10-25T10:42:07.123Z',
      summary: 'S',
      areas: ['web'],
      related: ['abc'],
      pr: 16,
      type: 'fix',
      createdAt: '2026-10-20T08:01:02.003Z',
      tags: ['board'],
      blockedBy: [],
      description: 'Definition',
    })
  })
})

describe('migrateV6', () => {
  it('keeps every field and gives the task no tags', () => {
    expect(
      migrateV6({
        version: 6,
        title: 'Old',
        status: 'to_do',
        updatedAt: '2026-10-25T10:42:07.123Z',
        summary: 'S',
        areas: ['web'],
        related: ['abc'],
        pr: 16,
        type: 'fix',
        createdAt: '2026-10-20T08:01:02.003Z',
        description: 'Definition',
      })
    ).toEqual({
      version: 7,
      title: 'Old',
      status: 'to_do',
      updatedAt: '2026-10-25T10:42:07.123Z',
      summary: 'S',
      areas: ['web'],
      related: ['abc'],
      pr: 16,
      type: 'fix',
      createdAt: '2026-10-20T08:01:02.003Z',
      tags: [],
      description: 'Definition',
    })
  })
})

describe('migrateV5', () => {
  it('keeps every field and dates the task to the first commit', () => {
    expect(
      migrateV5({
        version: 5,
        title: 'Old',
        status: 'to_do',
        updatedAt: '2026-10-25T10:42:07.123Z',
        summary: 'S',
        areas: ['web'],
        related: ['abc'],
        pr: 16,
        type: 'fix',
        description: 'Definition',
      })
    ).toEqual({
      version: 6,
      title: 'Old',
      status: 'to_do',
      updatedAt: '2026-10-25T10:42:07.123Z',
      summary: 'S',
      areas: ['web'],
      related: ['abc'],
      pr: 16,
      type: 'fix',
      createdAt: FIRST_COMMIT_AT,
      description: 'Definition',
    })
  })

  it("uses the first commit's time (2025-11-20T10:19:47+01:00)", () => {
    expect(GITTASKER_FIRST_COMMIT_AT).toBe(FIRST_COMMIT_AT)
    expect(new Date('2025-11-20T10:19:47+01:00').toISOString()).toBe(
      GITTASKER_FIRST_COMMIT_AT
    )
  })
})

describe('migrateV4', () => {
  it('keeps every field and makes the task a feature', () => {
    expect(
      migrateV4({
        version: 4,
        title: 'Old',
        status: 'to_do',
        updatedAt: '2026-10-25T10:42:07.123Z',
        summary: 'S',
        areas: ['web'],
        related: ['abc'],
        pr: 16,
        description: 'Definition',
      })
    ).toEqual({
      version: 5,
      title: 'Old',
      status: 'to_do',
      updatedAt: '2026-10-25T10:42:07.123Z',
      summary: 'S',
      areas: ['web'],
      related: ['abc'],
      pr: 16,
      type: 'feature',
      description: 'Definition',
    })
  })
})

describe('migrateV3', () => {
  it('keeps every field and leaves the fields for agents empty', () => {
    expect(
      migrateV3({
        version: 3,
        title: 'Old',
        status: 'to_do',
        updatedAt: '2026-10-25T10:42:07.123Z',
        description: 'Definition',
      })
    ).toEqual({
      version: 4,
      title: 'Old',
      status: 'to_do',
      updatedAt: '2026-10-25T10:42:07.123Z',
      summary: '',
      areas: [],
      related: [],
      pr: null,
      description: 'Definition',
    })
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
