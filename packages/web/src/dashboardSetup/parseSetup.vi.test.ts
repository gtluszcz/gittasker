import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { INITIAL_BOARD_PANE } from '@monorepo/web/src/boardLayout'
import { columnKey } from '@monorepo/web/src/closedColumns'
import {
  DAMAGED,
  NEWER,
  parseSetup,
  parseVersioned,
  storedProblem,
} from '@monorepo/web/src/dashboardSetup/parseSetup'
import {
  migrateV1,
  migrateV2,
} from '@monorepo/web/src/dashboardSetup/migrations'
import {
  DEFAULT_PROFILE,
  openProfiles,
  serializeSetup,
} from '@monorepo/web/src/dashboardSetup/profiles'
import type { ProjectProfiles } from '@monorepo/web/src/dashboardSetup/profiles'
import { LATEST_VERSION } from '@monorepo/web/src/dashboardSetup/versions'
import { DEFAULT_BLOCKER_DEPTHS } from '@monorepo/web/src/graphBlockers'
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
          blockers: { down: '2', up: '1' },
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

// A board pane's stored form, with some of its settings changed
const storedBoard = (change: Record<string, unknown>) => ({
  kind: 'pane',
  id: '1',
  pane: { view: 'board', state: { ...INITIAL_BOARD_PANE, ...change } },
})

// A stored version 1 setup, with some of a board's settings changed
const stored = (change: Record<string, unknown>) =>
  JSON.stringify({ version: 1, screen: storedBoard(change) })

// A stored setup of the latest version, with `profiles` as they are
const storedProfiles = (profiles: unknown[], current = DEFAULT_PROFILE) =>
  JSON.stringify({ version: LATEST_VERSION, current, profiles })

// A project with only Default, showing `screen`
const onlyDefault = (screen: PaneScreen): ProjectProfiles => ({
  current: DEFAULT_PROFILE,
  profiles: [{ name: DEFAULT_PROFILE, screen }],
})

// What a project's profiles are after being stored and read back
function roundTripProfiles(profiles: ProjectProfiles): ProjectProfiles {
  const content = parseSetup(serializeSetup(profiles))
  if (content instanceof Error) throw content
  return openProfiles(content)
}

// What a screen is after being stored and read back
function roundTrip(screen: PaneScreen) {
  return roundTripProfiles(onlyDefault(screen)).profiles[0]
}

describe('storing a setup', () => {
  it('reads back what it stored: every pane, split and setting', () => {
    expect(roundTrip(screen)).toEqual({ name: DEFAULT_PROFILE, screen })
  })

  it('reads back every profile, and which is current', () => {
    const profiles: ProjectProfiles = {
      current: 'Planning',
      profiles: [
        { name: DEFAULT_PROFILE, screen: singlePane(viewContent('board')) },
        { name: 'Planning', screen },
        { name: 'Workers', screen: singlePane(viewContent('graph')) },
      ],
    }
    expect(roundTripProfiles(profiles)).toEqual(profiles)
  })

  it('stores every view, so a new view can’t go without a schema', () => {
    for (const view of PANE_VIEW_IDS) {
      const screen = singlePane(viewContent(view))
      expect(roundTrip(screen)).toEqual({ name: DEFAULT_PROFILE, screen })
    }
  })

  it('writes the latest version', () => {
    expect(JSON.parse(serializeSetup(onlyDefault(screen)))).toMatchObject({
      version: LATEST_VERSION,
    })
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

  it('fails on a setup with no list of profiles or no current one', () => {
    expect(failure('{"version": 2}')).toMatch(/^current: /)
    expect(failure('{"version": 2, "current": "Default"}')).toMatch(
      /^profiles: /
    )
    expect(
      failure('{"version": 2, "current": "Default", "profiles": 5}')
    ).toMatch(/^profiles: /)
  })

  describe('a setup that breaks the profiles’ rules', () => {
    const board = storedBoard({})
    const profile = (name: string, screen: unknown = board) => ({
      name,
      screen,
    })

    it('fails on one bad profile: the whole setup is damaged', () => {
      expect(
        failure(
          storedProfiles([
            profile('Default'),
            profile('Damaged', storedBoard({ layout: 'diagonal' })),
          ])
        )
      ).toMatch(/^profiles\.1\.screen\.pane\.state\.layout: /)
      expect(failure(storedProfiles([profile('Default'), 5]))).toMatch(
        /^profiles\.1: /
      )
      expect(
        failure(storedProfiles([profile('Default'), profile(' ')]))
      ).toMatch(/^profiles\.1\.name: /)
    })

    it('fails with no Default first', () => {
      expect(failure(storedProfiles([]))).toBe(
        'profiles: Default must be the first profile'
      )
      expect(
        failure(storedProfiles([profile('A'), profile('Default')], 'A'))
      ).toBe('profiles: Default must be the first profile')
    })

    it('fails on a name used twice, ignoring case', () => {
      expect(
        failure(
          storedProfiles([profile('Default'), profile('A'), profile('a')])
        )
      ).toBe('profiles: Repeated profile name')
      expect(
        failure(storedProfiles([profile('Default'), profile('DEFAULT')]))
      ).toBe('profiles: Repeated profile name')
    })

    it('fails on a current profile that isn’t there', () => {
      expect(failure(storedProfiles([profile('Default')], 'Gone'))).toBe(
        'current: Not one of the profiles'
      )
    })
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

describe('migrating from version 1', () => {
  const v1 = { version: 1 as const, screen: storedBoard({}) as never }

  it('makes the screen the Default profile, on screen', () => {
    expect(migrateV1(v1)).toEqual({
      version: 2,
      current: 'Default',
      profiles: [{ name: 'Default', screen: v1.screen }],
    })
  })

  it('reads a stored version 1 setup as the latest version', () => {
    const content = parseSetup(stored({ layout: 'vertical' }))
    if (content instanceof Error) throw content
    expect(content.version).toBe(LATEST_VERSION)
    expect(openProfiles(content)).toEqual({
      current: DEFAULT_PROFILE,
      profiles: [
        {
          name: DEFAULT_PROFILE,
          screen: storedBoard({ layout: 'vertical' }),
        },
      ],
    })
  })

  it('still can’t read a version 1 setup of the wrong shape', () => {
    expect(parseSetup(stored({ layout: 'diagonal' }))).toBeInstanceOf(Error)
  })
})

describe('migrating from version 2', () => {
  // A Graph pane as a version 2 setup stored it, settings away from their
  // start
  const v2Graph = (id: string, change: Record<string, unknown> = {}) => ({
    kind: 'pane',
    id,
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
          back: [{}, { root: 'task_002', pan: { x: 1, y: 2 } }],
          forward: [{ root: 'task_003' }],
        },
        ...change,
      },
    },
  })
  // The same pane as it reads now
  const migrated = (id: string) => {
    const { root, subtitle, pan, zoom, history } = v2Graph(id).pane.state
    return {
      kind: 'pane',
      id,
      pane: {
        view: 'graph',
        state: {
          root,
          subtitle,
          blockers: { down: 'all', up: 'off' },
          pan,
          zoom,
          history,
        },
      },
    }
  }
  const split = {
    kind: 'split',
    id: '9',
    direction: 'row',
    ratio: 0.25,
    first: storedBoard({ layout: 'vertical' }),
    second: {
      kind: 'split',
      id: '8',
      direction: 'column',
      ratio: 0.5,
      first: v2Graph('2'),
      second: v2Graph('3'),
    },
  }
  const v2 = (current: string, profiles: unknown[]) =>
    JSON.stringify({ version: 2, current, profiles })

  it('sends a Graph pane’s link settings back to the start, keeping the rest', () => {
    const content = parseSetup(
      v2(DEFAULT_PROFILE, [{ name: DEFAULT_PROFILE, screen: v2Graph('1') }])
    )
    if (content instanceof Error) throw content
    expect(content.version).toBe(LATEST_VERSION)
    expect(content.profiles[0]?.screen).toEqual(migrated('1'))
  })

  it('starts from what a new Graph pane starts from', () => {
    expect(migrated('1').pane.state.blockers).toEqual(DEFAULT_BLOCKER_DEPTHS)
  })

  it('reaches every pane of every profile, and leaves boards and splits alone', () => {
    const content = parseSetup(
      v2('Planning', [
        { name: DEFAULT_PROFILE, screen: storedBoard({}) },
        { name: 'Planning', screen: split },
      ])
    )
    if (content instanceof Error) throw content
    expect(content.current).toBe('Planning')
    expect(content.profiles).toEqual([
      { name: DEFAULT_PROFILE, screen: storedBoard({}) },
      {
        name: 'Planning',
        screen: {
          ...split,
          second: {
            ...split.second,
            first: migrated('2'),
            second: migrated('3'),
          },
        },
      },
    ])
  })

  it('takes a version 2 setup to version 3', () => {
    const screen = storedBoard({}) as never
    expect(
      migrateV2({
        version: 2,
        current: DEFAULT_PROFILE,
        profiles: [{ name: DEFAULT_PROFILE, screen }],
      })
    ).toEqual({
      version: 3,
      current: DEFAULT_PROFILE,
      profiles: [{ name: DEFAULT_PROFILE, screen }],
    })
  })

  it('opens a migrated pane, saves it as the latest version and reads it back', () => {
    const opened = parseSetup(
      v2(DEFAULT_PROFILE, [{ name: DEFAULT_PROFILE, screen: v2Graph('1') }])
    )
    if (opened instanceof Error) throw opened
    const profiles = openProfiles(opened)
    expect(roundTripProfiles(profiles)).toEqual(profiles)
  })

  it('still can’t read a version 2 setup of the wrong shape', () => {
    const damaged = v2Graph('1', { links: { direction: 'sideways' } })
    expect(
      parseSetup(
        v2(DEFAULT_PROFILE, [{ name: DEFAULT_PROFILE, screen: damaged }])
      )
    ).toBeInstanceOf(Error)
  })

  it('needs a version 3 Graph pane to say how far it goes', () => {
    expect(
      parseSetup(
        JSON.stringify({
          version: 3,
          current: DEFAULT_PROFILE,
          profiles: [{ name: DEFAULT_PROFILE, screen: v2Graph('1') }],
        })
      )
    ).toBeInstanceOf(Error)
  })
})

describe('storedProblem', () => {
  const latest = storedProfiles([
    { name: DEFAULT_PROFILE, screen: storedBoard({}) },
  ])

  it('allows a save over nothing', () => {
    expect(storedProblem(null)).toBeUndefined()
  })

  it('allows a save over a known version, an older one included', () => {
    expect(storedProblem(latest)).toBeUndefined()
    expect(storedProblem(stored({}))).toBeUndefined()
  })

  it('refuses one over a valid higher version', () => {
    const higher = LATEST_VERSION + 1
    expect(storedProblem(`{"version": ${String(higher)}}`)).toBe(NEWER)
    expect(storedProblem('{"version": 99, "anything": [1, 2]}')).toBe(NEWER)
  })

  it('refuses one over damaged data, saying what’s wrong', () => {
    for (const text of [
      '',
      '{"version": 2, "curr',
      'null',
      '[]',
      '{}',
      '{"version": "2"}',
      '{"version": 2.5}',
      '{"version": 0}',
      '{"version": 2}',
      stored({ layout: 'diagonal' }),
    ]) {
      expect(storedProblem(text)).toMatch(new RegExp(`^${DAMAGED} \\(.+\\)$`))
    }
  })

  it('doesn’t take damage in a higher version’s clothes for damage alone', () => {
    expect(storedProblem('{"version": 99, "curr')).toMatch(
      new RegExp(`^${DAMAGED}`)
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
