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

const linkDepth = z.enum(['off', '1', '2', '3', 'all'])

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

const graphPane = z.object({
  view: z.literal('graph'),
  state: z.object({
    root: z.string().optional(),
    subtitle: z.array(z.string()),
    links: z.object({
      direction: z.enum(['listed', 'listing', 'both']),
      depth: z.object({ blockedBy: linkDepth, related: linkDepth }),
      consecutive: z.boolean(),
      keepDirection: z.boolean(),
    }),
    pan: graphPan.optional(),
    zoom: z.number(),
    history: z.object({
      back: z.array(graphHistoryEntry),
      forward: z.array(graphHistoryEntry),
    }),
  }),
})

const paneContentV1 = z.discriminatedUnion('view', [boardPane, graphPane])
type PaneContentV1 = z.output<typeof paneContentV1>

export type PaneLeafV1 = { kind: 'pane'; id: string; pane: PaneContentV1 }

export type ScreenV1 =
  | PaneLeafV1
  | {
      kind: 'split'
      id: string
      direction: 'row' | 'column'
      ratio: number
      first: ScreenV1
      second: ScreenV1
    }

const screenV1: z.ZodType<ScreenV1> = z.lazy(() =>
  z.discriminatedUnion('kind', [
    z.object({
      kind: z.literal('pane'),
      id: z.string(),
      pane: paneContentV1,
    }),
    z.object({
      kind: z.literal('split'),
      id: z.string(),
      direction: z.enum(['row', 'column']),
      ratio: z.number().min(0).max(1),
      first: screenV1,
      second: screenV1,
    }),
  ])
)

// The ids of a screen's panes and splits
function nodeIds(screen: ScreenV1): string[] {
  return screen.kind === 'pane'
    ? [screen.id]
    : [screen.id, ...nodeIds(screen.first), ...nodeIds(screen.second)]
}

// Version 1: the arrangement of panes, each with its view and settings.
export const contentV1 = z.object({
  version: z.literal(1),
  screen: screenV1.refine(
    (screen) => {
      const ids = nodeIds(screen)
      return new Set(ids).size === ids.length
    },
    { error: 'Repeated pane id' }
  ),
})
export type ContentV1 = z.output<typeof contentV1>

// Every version's schema, oldest first
export const VERSIONS = [contentV1] as const

export type AnyContent = z.output<(typeof VERSIONS)[number]>

// The latest version, what the rest of the web uses
export type Content = ContentV1

export const LATEST_VERSION: Content['version'] = 1
