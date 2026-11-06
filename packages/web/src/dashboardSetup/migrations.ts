import { DEFAULT_PROFILE } from '@monorepo/web/src/dashboardSetup/versions'
import type {
  AnyContent,
  Content,
  ContentV1,
  ContentV2,
  ContentV3,
  ScreenV1,
  ScreenV3,
} from '@monorepo/web/src/dashboardSetup/versions'

// One migration per version but the latest: `migrateVn` takes a version n
// setup to version n + 1, or returns an Error if it can't. They're pure,
// and the stored setup isn't touched: the next save writes the latest
// version.

// Version 2 added profiles: the one screen there was is the project's
// Default profile, so nobody loses their dashboard
export function migrateV1(content: ContentV1): ContentV2 {
  return {
    version: 2,
    current: DEFAULT_PROFILE,
    profiles: [{ name: DEFAULT_PROFILE, screen: content.screen }],
  }
}

// What a Graph pane follows after version 3's migration: every blocker of
// its root and nothing above it, the blockers it showed by default. A fixed
// value, whatever the start is later on.
const BLOCKERS_FROM_V2 = { down: 'all', up: 'off' } as const

// A version 2 screen with its Graph panes' link settings replaced: the
// settings don't carry over, so they go back to the start, and everything
// else in the pane stays
function migrateScreenV2(screen: ScreenV1): ScreenV3 {
  if (screen.kind === 'split') {
    return {
      ...screen,
      first: migrateScreenV2(screen.first),
      second: migrateScreenV2(screen.second),
    }
  }
  if (screen.pane.view === 'board') return { ...screen, pane: screen.pane }
  const { root, subtitle, pan, zoom, history } = screen.pane.state
  return {
    ...screen,
    pane: {
      view: 'graph',
      state: {
        root,
        subtitle,
        blockers: BLOCKERS_FROM_V2,
        pan,
        zoom,
        history,
      },
    },
  }
}

// Version 3 replaced a Graph pane's link settings (direction, a depth per
// kind of link, two rules) with how far it follows blockers each way
export function migrateV2(content: ContentV2): ContentV3 {
  return {
    ...content,
    version: 3,
    profiles: content.profiles.map((profile) => ({
      ...profile,
      screen: migrateScreenV2(profile.screen),
    })),
  }
}

// Takes a setup of any version to the latest, one step at a time
export function migrate(content: AnyContent): Content | Error {
  switch (content.version) {
    case 1:
      return migrate(migrateV1(content))
    case 2:
      return migrate(migrateV2(content))
    case 3:
      return content
  }
}
