import { DEFAULT_PROFILE } from '@monorepo/web/src/dashboardSetup/versions'
import type {
  AnyContent,
  Content,
  ContentV1,
  ContentV2,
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

// Takes a setup of any version to the latest, one step at a time
export function migrate(content: AnyContent): Content | Error {
  switch (content.version) {
    case 1:
      return migrate(migrateV1(content))
    case 2:
      return content
  }
}
