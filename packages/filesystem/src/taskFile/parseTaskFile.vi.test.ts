import { describe, expect, it } from 'vitest'
import { parseTaskFile } from '@monorepo/filesystem/src/taskFile/parseTaskFile'
import { VERSIONS } from '@monorepo/filesystem/src/taskFile/versions'

function expectError(result: object | Error, message: string | RegExp) {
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

describe('parseTaskFile', () => {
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

    expect(parseTaskFile(text)).toEqual({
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
    expect(parseTaskFile(`${v8}blockedBy: []\n---\n`)).toMatchObject({
      version: 8,
      blockedBy: [],
    })
  })

  it('fails on a version 8 task without blockedBy', () => {
    const missing = 'Missing blockedBy (write blockedBy: [] for no blockers)'
    expectError(parseTaskFile(`${v8}---\n`), missing)
    expectError(parseTaskFile(`${v8}blockedBy:\n---\n`), missing)
  })

  it('accepts blockedBy written as a block list or quoted', () => {
    expect(
      parseTaskFile(`${v8}blockedBy:\n  - abc\n  - "def"\n---\n`)
    ).toMatchObject({ blockedBy: ['abc', 'def'] })
  })

  it('drops a repeated blocker, keeping the first', () => {
    expect(
      parseTaskFile(`${v8}blockedBy: [def, abc, def]\n---\n`)
    ).toMatchObject({ blockedBy: ['def', 'abc'] })
  })

  it('allows an id in both related and blockedBy', () => {
    expect(
      parseTaskFile(`${v8}related: [abc]\nblockedBy: [abc]\n---\n`)
    ).toMatchObject({ related: ['abc'], blockedBy: ['abc'] })
  })

  it('fails on a version 8 task with a malformed blocker', () => {
    expectError(
      parseTaskFile(`${v8}blockedBy: abc\n---\n`),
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
        parseTaskFile(`${v8}blockedBy: [ok, ${id}]\n---\n`),
        /^Invalid blockedBy: .* \(expected a task id, e\.g\. jBf6xnMJ9tkm9W09dcyTI\)$/
      )
    }
  })

  it('checks the version 7 fields in a version 8 task', () => {
    expectError(
      parseTaskFile(`${v8}tags: [Board]\nblockedBy: []\n---\n`),
      /^Invalid tags/
    )
    expectError(
      parseTaskFile(
        '---\ntitle: A\nversion: 8\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: S\ntype: fix\nblockedBy: []\n---\n'
      ),
      'Missing createdAt'
    )
  })

  it('ignores blockedBy in a version 7 task', () => {
    expect(
      parseTaskFile(
        `${v8.replace('version: 8', 'version: 7')}blockedBy: [a.md]\n---\n`
      )
    ).toMatchObject({ version: 8, blockedBy: [] })
  })

  it('reads a summary written as a folded block', () => {
    const text = [
      '---',
      'title: Show streaks',
      'version: 7',
      'type: feature',
      'status: in_progress',
      'updatedAt: 2026-10-25T10:42:07.123Z',
      'createdAt: 2026-10-20T08:01:02.003Z',
      'summary: >-',
      '  Count the days in a row with a review: shown on the',
      '  home screen, reset at midnight.',
      'areas: [app, ui]',
      'tags: [stats]',
      'related: [6eICbDSYYHdfpB1gQsTh6]',
      'pr: 12',
      '---',
      '',
      '## Definition',
      '',
    ].join('\n')

    expect(parseTaskFile(text)).toMatchObject({
      version: 8,
      summary:
        'Count the days in a row with a review: shown on the home screen, reset at midnight.',
      areas: ['app', 'ui'],
      tags: ['stats'],
      related: ['6eICbDSYYHdfpB1gQsTh6'],
      pr: 12,
      blockedBy: [],
      description: '## Definition',
    })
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

    expect(parseTaskFile(text)).toEqual({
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
    expect(parseTaskFile(`${v7}---\n`)).toMatchObject({ version: 8, tags: [] })
    expect(parseTaskFile(`${v7}tags:\n---\n`)).toMatchObject({ tags: [] })
    expect(parseTaskFile(`${v7}tags: []\n---\n`)).toMatchObject({ tags: [] })
  })

  it('accepts tags written as a block list or quoted', () => {
    expect(
      parseTaskFile(`${v7}tags:\n  - statistics\n  - "board"\n---\n`)
    ).toMatchObject({ tags: ['statistics', 'board'] })
  })

  it('drops a repeated tag, keeping the first', () => {
    expect(
      parseTaskFile(`${v7}tags: [board, statistics, board]\n---\n`)
    ).toMatchObject({ tags: ['board', 'statistics'] })
  })

  it('fails on a version 7 task with a malformed tag', () => {
    expectError(
      parseTaskFile(`${v7}tags: board\n---\n`),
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
        parseTaskFile(`${v7}tags: [ok, ${tag}]\n---\n`),
        /^Invalid tags: .* \(expected lowercase letters, digits and hyphens, e\.g\. card-subtitle\)$/
      )
    }
  })

  it('checks the version 6 fields in a version 7 task', () => {
    expectError(
      parseTaskFile(
        '---\ntitle: A\nversion: 7\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: S\ntype: fix\ntags: [board]\n---\n'
      ),
      'Missing createdAt'
    )
  })

  it('ignores tags in a version 6 task', () => {
    expect(
      parseTaskFile(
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

    expect(parseTaskFile(text)).toEqual({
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
      parseTaskFile(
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
    expectError(parseTaskFile(`${v6}---\n`), 'Missing createdAt')
    expectError(parseTaskFile(`${v6}createdAt:\n---\n`), 'Missing createdAt')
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
        parseTaskFile(`${v6}createdAt: ${createdAt}\n---\n`),
        /^Invalid createdAt: .* \(expected e\.g\. 2026-10-25T10:42:07\.123Z\)$/
      )
    }
  })

  it('accepts a quoted createdAt', () => {
    expect(
      parseTaskFile(
        '---\ntitle: A\nversion: 6\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: S\ntype: fix\ncreatedAt: "2026-10-20T08:01:02.003Z"\n---\n'
      )
    ).toMatchObject({ version: 8, createdAt: '2026-10-20T08:01:02.003Z' })
  })

  it('checks the version 5 fields in a version 6 task', () => {
    const v6 =
      '---\ntitle: A\nversion: 6\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\ncreatedAt: 2026-10-20T08:01:02.003Z\n'
    expectError(parseTaskFile(`${v6}summary: S\n---\n`), 'Missing type')
    expectError(parseTaskFile(`${v6}type: fix\n---\n`), 'Missing summary')
    expectError(
      parseTaskFile(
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

    expect(parseTaskFile(text)).toEqual({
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
      parseTaskFile(
        '---\ntitle: A\nversion: 5\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: S\ntype: fix\ncreatedAt: not a time\n---\n'
      )
    ).toMatchObject({ version: 8, createdAt: FIRST_COMMIT_AT })
  })

  it('parses each type', () => {
    const v5 =
      '---\ntitle: A\nversion: 5\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: S\n'
    for (const type of ['feature', 'chore', 'fix']) {
      expect(parseTaskFile(`${v5}type: ${type}\n---\n`)).toMatchObject({
        version: 8,
        type,
      })
    }
  })

  it('fails on a version 5 task without a valid type', () => {
    const v5 =
      '---\ntitle: A\nversion: 5\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: S\n'
    expectError(parseTaskFile(`${v5}---\n`), 'Missing type')
    expectError(parseTaskFile(`${v5}type:\n---\n`), 'Missing type')
    expectError(parseTaskFile(`${v5}type: bug\n---\n`), 'Invalid type: "bug"')
    expectError(parseTaskFile(`${v5}type: Fix\n---\n`), 'Invalid type: "Fix"')
    expectError(parseTaskFile(`${v5}type: [fix]\n---\n`), 'Invalid type')
  })

  it('checks the version 4 fields in a version 5 task', () => {
    expectError(
      parseTaskFile(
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

    expect(parseTaskFile(text)).toEqual({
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
      parseTaskFile(
        '---\ntitle: A\nversion: 4\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: S\n---\n'
      )
    ).toMatchObject({ summary: 'S', areas: [], related: [], pr: null })
  })

  it('fails on a version 4 task without a summary', () => {
    const v4 =
      '---\ntitle: A\nversion: 4\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\n'
    expectError(parseTaskFile(`${v4}---\n`), 'Missing summary')
    expectError(parseTaskFile(`${v4}summary: " "\n---\n`), 'Missing summary')
    expectError(parseTaskFile(`${v4}summary: [a]\n---\n`), 'Invalid summary')
  })

  it('fails on invalid version 4 lists and pr', () => {
    const v4 =
      '---\ntitle: A\nversion: 4\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: S\n'
    expectError(parseTaskFile(`${v4}areas: web\n---\n`), 'Invalid areas')
    expectError(parseTaskFile(`${v4}areas: [web, 1]\n---\n`), 'Invalid areas')
    expectError(parseTaskFile(`${v4}related: ['']\n---\n`), 'Invalid related')
    expectError(parseTaskFile(`${v4}pr: '16'\n---\n`), 'Invalid pr')
    expectError(parseTaskFile(`${v4}pr: 0\n---\n`), 'Invalid pr')
    expectError(parseTaskFile(`${v4}pr: 1.5\n---\n`), 'Invalid pr')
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

    expect(parseTaskFile(text)).toEqual({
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
        parseTaskFile(`---\ntitle: A\nversion: 2\nstatus: ${status}\n---\n`)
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
    expect(parseTaskFile('---\ntitle: A\nversion: 1\n---\nBody\n')).toEqual({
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
      parseTaskFile('---\ntitle: A\nversion: 1\nstatus: to_do\n---\n')
    ).toMatchObject({
      version: 8,
      status: 'finished',
      updatedAt: '2026-10-25T09:59:31.862Z',
    })
  })

  it('parses an empty body', () => {
    expect(parseTaskFile('---\ntitle: A\nversion: 1\n---')).toEqual({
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

    expect(parseTaskFile(text)).toEqual({
      title: 'A',
      version: 8,
      status: 'finished',
      updatedAt: '2026-10-25T09:59:31.862Z',
      ...NO_AGENT_FIELDS,
      description: 'Body',
    })
  })

  it('fails without frontmatter', () => {
    expectError(parseTaskFile('Just text'), 'Missing frontmatter')
    expectError(parseTaskFile(''), 'Missing frontmatter')
  })

  it('fails on unclosed frontmatter', () => {
    expectError(
      parseTaskFile('---\ntitle: A\nversion: 1\n'),
      'Missing frontmatter'
    )
  })

  it('fails on invalid YAML', () => {
    expectError(
      parseTaskFile('---\ntitle: [unclosed\nversion: 1\n---\n'),
      /^Invalid frontmatter: /
    )
  })

  it('fails when the frontmatter is not key-value pairs', () => {
    expectError(parseTaskFile('---\n- a\n- b\n---\n'), 'Invalid frontmatter')
    expectError(parseTaskFile('---\n---\n'), 'Invalid frontmatter')
  })

  it('fails without a version', () => {
    expectError(parseTaskFile('---\ntitle: A\n---\n'), 'Missing version')
  })

  it('fails on a version that is not an integer', () => {
    expectError(
      parseTaskFile('---\ntitle: A\nversion: one\n---\n'),
      'Invalid version'
    )
    expectError(
      parseTaskFile('---\ntitle: A\nversion: 1.5\n---\n'),
      'Invalid version'
    )
  })

  it('fails on an unknown version', () => {
    expectError(
      parseTaskFile('---\ntitle: A\nversion: 9\n---\n'),
      'Unknown version: 9'
    )
    expectError(
      parseTaskFile('---\ntitle: A\nversion: 0\n---\n'),
      'Unknown version: 0'
    )
  })

  it('fails without a title', () => {
    expectError(parseTaskFile('---\nversion: 1\n---\n'), 'Missing title')
    expectError(
      parseTaskFile('---\ntitle:\nversion: 1\n---\n'),
      'Missing title'
    )
    expectError(
      parseTaskFile('---\ntitle: " "\nversion: 1\n---\n'),
      'Missing title'
    )
  })

  it('fails on a title that is not text', () => {
    expectError(
      parseTaskFile('---\ntitle: [a]\nversion: 1\n---\n'),
      'Invalid title'
    )
  })

  it('fails on a version 2 task without a title', () => {
    expectError(
      parseTaskFile('---\nversion: 2\nstatus: to_do\n---\n'),
      'Missing title'
    )
  })

  it('fails on a version 2 task without a status', () => {
    expectError(
      parseTaskFile('---\ntitle: A\nversion: 2\n---\n'),
      'Missing status'
    )
    expectError(
      parseTaskFile('---\ntitle: A\nversion: 2\nstatus:\n---\n'),
      'Missing status'
    )
  })

  it('fails on an unknown status', () => {
    expectError(
      parseTaskFile('---\ntitle: A\nversion: 2\nstatus: done\n---\n'),
      'Invalid status: "done"'
    )
    expectError(
      parseTaskFile('---\ntitle: A\nversion: 2\nstatus: 1\n---\n'),
      'Invalid status: 1'
    )
    expectError(
      parseTaskFile('---\ntitle: A\nversion: 2\nstatus: To_Do\n---\n'),
      'Invalid status'
    )
  })

  it('fails on a version that is null or text', () => {
    expectError(
      parseTaskFile('---\ntitle: A\nversion:\n---\n'),
      'Invalid version: null'
    )
    expectError(
      parseTaskFile('---\ntitle: A\nversion: "1"\n---\n'),
      'Invalid version: "1"'
    )
  })

  it('reports an unknown version before any other problem', () => {
    expectError(
      parseTaskFile('---\nversion: 9\nstatus: done\n---\n'),
      'Unknown version: 9'
    )
  })

  it("fails with the declared version's rule, not another version's", () => {
    // Version 1 has no status, so only version 2's rule can fail here.
    expectError(
      parseTaskFile('---\ntitle: A\nversion: 2\nstatus: done\n---\n'),
      'Invalid status: "done"'
    )
    // Missing in version 8, while version 1 needs only the title.
    expectError(
      parseTaskFile(
        '---\nversion: 8\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: S\ntype: fix\ncreatedAt: 2026-10-20T08:01:02.003Z\nblockedBy: []\n---\n'
      ),
      'Missing title'
    )
  })

  it('reports the first broken field, in the order they are checked', () => {
    expectError(
      parseTaskFile(
        '---\nversion: 8\nstatus: done\ntype: bug\nblockedBy: a.md\n---\n'
      ),
      'Missing title'
    )
    expectError(
      parseTaskFile(
        '---\ntitle: A\nversion: 8\nstatus: done\ntype: bug\nblockedBy: a.md\n---\n'
      ),
      'Invalid status: "done"'
    )
  })

  it('ignores the fields of later versions in an older one', () => {
    expect(
      parseTaskFile(
        '---\ntitle: A\nversion: 2\nstatus: to_do\nupdatedAt: never\nsummary: [x]\npr: no\ntype: bug\ncreatedAt: 1\ntags: [Bad]\nblockedBy: a.md\n---\n'
      )
    ).toMatchObject({
      version: 8,
      updatedAt: '2026-10-25T09:59:31.862Z',
      summary: '',
      pr: null,
      type: 'feature',
      tags: [],
      blockedBy: [],
    })
  })

  it('reads the body as the description, never a description field', () => {
    expect(
      parseTaskFile(
        '---\ntitle: A\nversion: 1\ndescription: X\n---\n\n  Body\n'
      )
    ).toMatchObject({ description: 'Body' })
  })

  it('trims the title, summary and list items', () => {
    expect(
      parseTaskFile(
        `---\ntitle: " A "\nversion: 4\nstatus: to_do\nupdatedAt: 2026-10-25T10:42:07.123Z\nsummary: " S "\nareas: [" web "]\nrelated: [" abc "]\n---\n`
      )
    ).toMatchObject({
      title: 'A',
      summary: 'S',
      areas: ['web'],
      related: ['abc'],
    })
  })
})

describe('VERSIONS', () => {
  it('has one schema per version, oldest first', () => {
    expect(VERSIONS.map((schema) => schema.shape.version.value)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8,
    ])
  })
})
