import type {
  AnyContent,
  Content,
  ContentV1,
  ContentV2,
  ContentV3,
  ContentV4,
  ContentV5,
  ContentV6,
  ContentV7,
  ContentV8,
} from '@monorepo/filesystem/src/taskFile/versions'

// One migration per version but the latest: `migrateVn` takes a version n
// task to version n + 1, or returns an Error if it can't. They're pure: the
// file on disk is never touched, and the values they fill in are fixed.

// Version 1 had no status: tasks written before version 2 are done.
export function migrateV1(content: ContentV1): ContentV2 | Error {
  return { ...content, version: 2, status: 'finished' }
}

// The moment format version 3 was introduced, chosen by the user. Version 1
// and 2 files didn't record when they were edited, so they migrate with this
// time: every real version 3 edit is later, so an upgraded copy of a task
// always counts as newer than a version 2 copy of it.
export const VERSION_3_INTRODUCED_AT = '2026-10-25T09:59:31.862Z'

// Version 2 had no `updatedAt`; it gets `VERSION_3_INTRODUCED_AT`.
export function migrateV2(content: ContentV2): ContentV3 | Error {
  return { ...content, version: 3, updatedAt: VERSION_3_INTRODUCED_AT }
}

// Version 3 had none of the fields for agents; the task's body still holds
// the same information.
export function migrateV3(content: ContentV3): ContentV4 | Error {
  return {
    ...content,
    version: 4,
    summary: '',
    areas: [],
    related: [],
    pr: null,
  }
}

// Version 4 had no type: every task written before version 5 is a feature.
export function migrateV4(content: ContentV4): ContentV5 | Error {
  return { ...content, version: 5, type: 'feature' }
}

// When gittasker's first commit ("Init repository", d70af68) was made,
// chosen by the user. Files before version 6 didn't record when they were
// created, so they migrate with this time: no task is older than the repo.
// It's never read from git.
export const GITTASKER_FIRST_COMMIT_AT = '2025-11-20T09:19:47.000Z'

// Version 5 had no `createdAt`; it gets `GITTASKER_FIRST_COMMIT_AT`.
export function migrateV5(content: ContentV5): ContentV6 | Error {
  return { ...content, version: 6, createdAt: GITTASKER_FIRST_COMMIT_AT }
}

// Version 6 had no tags.
export function migrateV6(content: ContentV6): ContentV7 | Error {
  return { ...content, version: 7, tags: [] }
}

// Version 7 had no blockers.
export function migrateV7(content: ContentV7): ContentV8 | Error {
  return { ...content, version: 8, blockedBy: [] }
}

// Migrates a task one version at a time up to the latest. It takes an Error
// too, so each migration's result can be passed straight on.
export function migrate(content: AnyContent | Error): Content | Error {
  if (content instanceof Error) return content
  switch (content.version) {
    case 1:
      return migrate(migrateV1(content))
    case 2:
      return migrate(migrateV2(content))
    case 3:
      return migrate(migrateV3(content))
    case 4:
      return migrate(migrateV4(content))
    case 5:
      return migrate(migrateV5(content))
    case 6:
      return migrate(migrateV6(content))
    case 7:
      return migrate(migrateV7(content))
    case 8:
      return content
  }
}
