import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { INITIAL_BOARD_PANE } from '@monorepo/web/src/boardLayout'
import { columnKey } from '@monorepo/web/src/closedColumns'
import {
  keptUnreadable,
  parseSetup,
  parseVersioned,
  serializeSetup,
} from '@monorepo/web/src/dashboardSetup/parseSetup'
import { restoreScreen } from '@monorepo/web/src/dashboardSetup/restoreScreen'
import { LATEST_VERSION } from '@monorepo/web/src/dashboardSetup/versions'
import { INITIAL_GRAPH_PANE } from '@monorepo/web/src/graphPane'
import type { PaneScreen } from '@monorepo/web/src/paneScreen'
import { singlePane } from '@monorepo/web/src/paneTree'
import { PANE_VIEW_IDS, viewContent } from '@monorepo/web/src/paneViews'

// Every setting away from its start, the values `JSON` can't keep as they
// are (`undefined`) included
const screen: PaneScreen = {
  kind: 'split',
  id: '2',
  direction: 'row',
  ratio: 0.3,
  first: {
    kind: 'pane',
    id: '1',
    pane: {
      view: 'board',
      state: {
        grouping: { columns: 'type', sections: null },
        layout: 'vertical',
        subtitle: ['tags', 'id'],
        filters: [
          {
            field: 'status',
            condition: { kind: 'oneOf', groups: ['to_do', 'in_progress'] },
          },
          { field: 'tag', condition: { kind: 'oneOf', groups: ['gone-tag'] } },
        ],
        closedColumns: [columnKey('type', 'fix')],
      },
    },
  },
  second: {
    kind: 'split',
    id: '4',
    direction: 'column',
    ratio: 0.75,
    first: {
      kind: 'pane',
      id: '3',
      pane: {
        view: 'graph',
        state: {
          root: 'task_001',
          subtitle: ['status'],
          links: {
            direction: 'both',
            depth: { blockedBy: '2', related: 'off' },
            consecutive: false,
            keepDirection: false,
          },
          pan: { x: -12.5, y: 40 },
          zoom: 0.5,
          history: {
            back: [
              { root: undefined, pan: undefined },
              { root: 'task_002', pan: { x: 1, y: 2 } },
            ],
            forward: [{ root: 'task_003', pan: undefined }],
          },
        },
      },
    },
    second: {
      kind: 'pane',
      id: '5',
      pane: { view: 'graph', state: INITIAL_GRAPH_PANE },
    },
  },
}

// A stored setup, with some of a board's settings changed
const stored = (change: Record<string, unknown>) =>
  JSON.stringify({
    version: 1,
    screen: {
      kind: 'pane',
      id: '1',
      pane: { view: 'board', state: { ...INITIAL_BOARD_PANE, ...change } },
    },
  })

// What a screen is after being stored and read back
function roundTrip(screen: PaneScreen): PaneScreen {
  const content = parseSetup(serializeSetup(screen, undefined))
  if (content instanceof Error) throw content
  return restoreScreen(content.screen)
}

describe('storing a setup', () => {
  it('reads back what it stored: every pane, split and setting', () => {
    expect(roundTrip(screen)).toEqual(screen)
  })

  it('stores every view, so a new view can’t go without a schema', () => {
    for (const view of PANE_VIEW_IDS) {
      const screen = singlePane(viewContent(view))
      expect(roundTrip(screen)).toEqual(screen)
    }
  })

  it('writes the latest version', () => {
    expect(JSON.parse(serializeSetup(screen, undefined))).toMatchObject({
      version: LATEST_VERSION,
    })
  })

  it('keeps unreadable data out of the setup, under its own key', () => {
    const text = serializeSetup(singlePane(viewContent('board')), 'damaged{')
    expect(keptUnreadable(text)).toBe('damaged{')
    expect(parseSetup(text)).not.toBeInstanceOf(Error)
    expect(keptUnreadable(serializeSetup(screen, undefined))).toBeUndefined()
  })

  it('finds no unreadable data in text that isn’t JSON', () => {
    expect(keptUnreadable('{')).toBeUndefined()
  })
})

describe('parseSetup', () => {
  const failure = (text: string) => {
    const result = parseSetup(text)
    return result instanceof Error ? result.message : undefined
  }

  it('fails on text that isn’t JSON', () => {
    expect(failure('{"version": 1')).toMatch(/^Invalid JSON/)
    expect(failure('')).toMatch(/^Invalid JSON/)
  })

  it('fails on JSON that isn’t an object', () => {
    expect(failure('null')).toBe('Expected key-value pairs')
    expect(failure('[1]')).toBe('Expected key-value pairs')
    expect(failure('5')).toBe('Expected key-value pairs')
  })

  it('fails on a missing or malformed version', () => {
    expect(failure('{}')).toBe('Missing version')
    expect(failure('{"version": "1"}')).toBe('Invalid version: "1"')
    expect(failure('{"version": 1.5}')).toBe('Invalid version: 1.5')
  })

  it('fails on a version from a newer build', () => {
    expect(failure(`{"version": ${String(LATEST_VERSION + 1)}}`)).toBe(
      `Unknown version: ${String(LATEST_VERSION + 1)}`
    )
  })

  it('fails on the known version with the wrong shape, naming the place', () => {
    expect(failure('{"version": 1}')).toMatch(/^screen: /)
    expect(failure(stored({ layout: 'diagonal' }))).toMatch(
      /^screen\.pane\.state\.layout: /
    )
    expect(failure(stored({ filters: 'all' }))).toMatch(
      /^screen\.pane\.state\.filters: /
    )
  })

  it('fails on an unknown view, a ratio out of range and repeated ids', () => {
    const pane = (id: string, view = 'board') => ({
      kind: 'pane',
      id,
      pane: { view, state: INITIAL_BOARD_PANE },
    })
    const split = (first: unknown, second: unknown, ratio = 0.5) =>
      JSON.stringify({
        version: 1,
        screen: {
          kind: 'split',
          id: '9',
          direction: 'row',
          ratio,
          first,
          second,
        },
      })
    expect(failure(split(pane('1'), pane('2')))).toBeUndefined()
    expect(failure(split(pane('1'), pane('2', 'timeline')))).toBeDefined()
    expect(failure(split(pane('1'), pane('2'), 1.5))).toBeDefined()
    expect(failure(split(pane('1'), pane('1')))).toBe(
      'screen: Repeated pane id'
    )
  })
})

describe('parseVersioned', () => {
  // A made-up format: version 2 adds `size`, version 3 renames `name`
  const v1 = z.object({ version: z.literal(1), name: z.string() })
  const v2 = z.object({
    version: z.literal(2),
    name: z.string(),
    size: z.number(),
  })
  const v3 = z.object({
    version: z.literal(3),
    title: z.string(),
    size: z.number(),
  })
  type V1 = z.output<typeof v1>
  type V2 = z.output<typeof v2>
  type V3 = z.output<typeof v3>
  const migrateV1 = (content: V1): V2 => ({ ...content, version: 2, size: 0 })
  const migrateV2 = (content: V2): V3 | Error =>
    content.size < 0
      ? new Error('Negative size')
      : { version: 3, title: content.name, size: content.size }
  const migrate = (content: V1 | V2 | V3): V3 | Error => {
    switch (content.version) {
      case 1:
        return migrate(migrateV1(content))
      case 2:
        return migrateV2(content)
      case 3:
        return content
    }
  }
  const parse = (data: unknown) => parseVersioned(data, [v1, v2, v3], migrate)

  it('migrates an older version through every step to the latest', () => {
    expect(parse({ version: 1, name: 'a' })).toEqual({
      version: 3,
      title: 'a',
      size: 0,
    })
    expect(parse({ version: 2, name: 'a', size: 4 })).toEqual({
      version: 3,
      title: 'a',
      size: 4,
    })
  })

  it('leaves the latest version as it is, dropping unknown fields', () => {
    expect(parse({ version: 3, title: 'a', size: 1, extra: true })).toEqual({
      version: 3,
      title: 'a',
      size: 1,
    })
  })

  it('reports the error of the version the data declares', () => {
    expect(parse({ version: 2, name: 'a' })).toEqual(
      new Error('size: Invalid input: expected number, received undefined')
    )
  })

  it('reports a migration that can’t be done', () => {
    expect(parse({ version: 2, name: 'a', size: -1 })).toEqual(
      new Error('Negative size')
    )
  })

  it('reports a version past the last one', () => {
    expect(parse({ version: 4 })).toEqual(new Error('Unknown version: 4'))
  })
})
