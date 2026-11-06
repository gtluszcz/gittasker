import { z } from 'zod'

// The stored form of a project's dashboard setup: one schema per format
// version, each `version` a literal, like the task files' (but a format of
// its own, which has nothing to do with theirs). It's JSON, so a value left
// out here is `undefined` in the pane's state.
//
// A schema checks a setup's shape. It doesn't check names that come and go
// with the code (board fields, subtitle items) or with the project (tasks,
// groups): those are plain strings here, and `restoreScreen` drops what's
// gone. So adding a board field or a subtitle item needs no new version; a
// new view does, since its state needs a schema.
//
// To add a version: write its schema here, reusing the parts whose form
// stays the same, add it to `VERSIONS`, point `Content` and `LATEST_VERSION`
// at it, and add the migration to it from the version before
// (`migrations.ts`), with tests. A stored setup is never rewritten to
// migrate it: the next save writes the latest version.

const graphPan = z.object({ x: z.number(), y: z.number() })

const graphHistoryEntry = z.object({
  root: z.string().optional(),
  pan: graphPan.optional(),
})

const depth = z.enum(['off', '1', '2', '3', 'all'])

const boardPane = z.object({
  view: z.literal('board'),
  state: z.object({
    grouping: z.object({
      columns: z.string(),
      sections: z.string().nullable(),
    }),
    layout: z.enum(['horizontal', 'vertical']),
    subtitle: z.array(z.string()),
    filters: z.array(
      z.object({
        field: z.string(),
        condition: z.object({
          kind: z.literal('oneOf'),
          groups: z.array(z.string()),
        }),
      })
    ),
    closedColumns: z.array(z.string()),
  }),
})

const graphState = z.object({
  root: z.string().optional(),
  subtitle: z.array(z.string()),
  links: z.object({
    direction: z.enum(['listed', 'listing', 'both']),
    depth: z.object({ blockedBy: depth, related: depth }),
    consecutive: z.boolean(),
    keepDirection: z.boolean(),
  }),
  pan: graphPan.optional(),
  zoom: z.number(),
  history: z.object({
    back: z.array(graphHistoryEntry),
    forward: z.array(graphHistoryEntry),
  }),
})

const graphPaneV1 = z.object({
  view: z.literal('graph'),
  state: graphState,
})

const paneContentV1 = z.discriminatedUnion('view', [boardPane, graphPaneV1])
type PaneContentV1 = z.output<typeof paneContentV1>

// A pane of version 3: the Graph's `links` became `blockers`, how far it
// follows blockers each way from the root
const graphPaneV3 = z.object({
  view: z.literal('graph'),
  state: graphState
    .omit({ links: true })
    .extend({ blockers: z.object({ down: depth, up: depth }) }),
})

const paneContentV3 = z.discriminatedUnion('view', [boardPane, graphPaneV3])
type PaneContentV3 = z.output<typeof paneContentV3>

type PaneLeaf<Pane> = { kind: 'pane'; id: string; pane: Pane }

type Screen<Pane> =
  | PaneLeaf<Pane>
  | {
      kind: 'split'
      id: string
      direction: 'row' | 'column'
      ratio: number
      first: Screen<Pane>
      second: Screen<Pane>
    }

export type ScreenV1 = Screen<PaneContentV1>
export type PaneLeafV3 = PaneLeaf<PaneContentV3>
export type ScreenV3 = Screen<PaneContentV3>

// The ids of a screen's panes and splits
function nodeIds<Pane>(screen: Screen<Pane>): string[] {
  return screen.kind === 'pane'
    ? [screen.id]
    : [screen.id, ...nodeIds(screen.first), ...nodeIds(screen.second)]
}

// A screen as stored: the same in every version but for its panes
function storedScreen<Pane>(pane: z.ZodType<Pane>) {
  const screen: z.ZodType<Screen<Pane>> = z.lazy(() =>
    z.discriminatedUnion('kind', [
      z.object({
        kind: z.literal('pane'),
        id: z.string(),
        pane,
      }),
      z.object({
        kind: z.literal('split'),
        id: z.string(),
        direction: z.enum(['row', 'column']),
        ratio: z.number().min(0).max(1),
        first: screen,
        second: screen,
      }),
    ])
  )
  return screen.refine(
    (screen) => {
      const ids = nodeIds(screen)
      return new Set(ids).size === ids.length
    },
    { error: 'Repeated pane id' }
  )
}

// Version 1: the arrangement of panes, each with its view and settings.
export const contentV1 = z.object({
  version: z.literal(1),
  screen: storedScreen(paneContentV1),
})
export type ContentV1 = z.output<typeof contentV1>

// The profile every project has (`profiles.ts`). Its name is part of the
// format: a version 1 setup becomes this profile.
export const DEFAULT_PROFILE = 'Default'

const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

// A setup with profiles: a project's profiles, each a named screen, and the
// one on screen. Default is first, a name is unique ignoring case, and
// `current` is one of them: anything else is a damaged setup, like any other
// wrong shape.
function storedProfiles<Version extends number, Pane>(
  version: Version,
  pane: z.ZodType<Pane>
) {
  return z
    .object({
      version: z.literal(version),
      current: z.string(),
      profiles: z
        .array(
          z.object({
            name: z.string().trim().min(1),
            screen: storedScreen(pane),
          })
        )
        .refine((profiles) => profiles[0]?.name === DEFAULT_PROFILE, {
          error: `${DEFAULT_PROFILE} must be the first profile`,
        })
        .refine(
          (profiles) =>
            profiles.every(
              ({ name }, index) =>
                !profiles
                  .slice(0, index)
                  .some((earlier) => sameName(earlier.name, name))
            ),
          { error: 'Repeated profile name' }
        ),
    })
    .refine(
      ({ current, profiles }) => profiles.some(({ name }) => name === current),
      { error: 'Not one of the profiles', path: ['current'] }
    )
}

// Version 2: the profiles, each screen's panes as in version 1.
export const contentV2 = storedProfiles(2, paneContentV1)
export type ContentV2 = z.output<typeof contentV2>

// Version 3: a Graph pane's link settings became how far it follows blockers
// each way from the root.
export const contentV3 = storedProfiles(3, paneContentV3)
export type ContentV3 = z.output<typeof contentV3>

// Every version's schema, oldest first
export const VERSIONS = [contentV1, contentV2, contentV3] as const

export type AnyContent = z.output<(typeof VERSIONS)[number]>

// The latest version, what the rest of the web uses
export type Content = ContentV3

export const LATEST_VERSION: Content['version'] = 3
