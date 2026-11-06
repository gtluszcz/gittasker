import type {
  AnyContent,
  Content,
} from '@monorepo/web/src/dashboardSetup/versions'

// One migration per version but the latest: `migrateVn` takes a version n
// setup to version n + 1, or returns an Error if it can't. They're pure,
// and the stored setup isn't touched: the next save writes the latest
// version. There's only version 1 so far, so nothing to migrate yet.

// Takes a setup of any version to the latest, one step at a time. Version
// 2 makes this a `switch` on `content.version`, with a `case` per version,
// like the task files' `migrate`.
export function migrate(content: AnyContent): Content | Error {
  return content
}
