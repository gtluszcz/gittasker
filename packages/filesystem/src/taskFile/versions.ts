import { z } from 'zod'
import {
  areas,
  blockedBy,
  createdAt,
  description,
  pr,
  related,
  status,
  summary,
  tags,
  title,
  type,
  updatedAt,
} from '@monorepo/filesystem/src/taskFile/fields'

// One schema per task file format version. Each reads a file's frontmatter,
// with the body as `description`, and drops the fields its version doesn't
// have. Fields are listed in the order they're checked, so a file breaking
// several rules gets the first one's error.
//
// To add a version: write its schema here, reusing the fields whose form
// stays the same (`fields.ts`), add it to `VERSIONS`, point `Content` at it
// and add the migration to it from the version before (`migrations.ts`).
// Only the user decides to change the format; changes go in a new version.

// Version 1: a title.
export const contentV1 = z.object({
  version: z.literal(1),
  title,
  description,
})
export type ContentV1 = z.output<typeof contentV1>

// Version 2: adds where the task stands.
export const contentV2 = z.object({
  version: z.literal(2),
  title,
  status,
  description,
})
export type ContentV2 = z.output<typeof contentV2>

// Version 3: adds when the file was last edited, so the latest copy of a
// task can be told apart from a fresh checkout of an old one.
export const contentV3 = z.object({
  version: z.literal(3),
  title,
  status,
  updatedAt,
  description,
})
export type ContentV3 = z.output<typeof contentV3>

// Version 4: adds what an agent needs to know about a task without reading
// its body: a summary, the packages it touches, connected tasks and its pull
// request.
export const contentV4 = z.object({
  version: z.literal(4),
  title,
  status,
  updatedAt,
  summary,
  areas,
  related,
  pr,
  description,
})
export type ContentV4 = z.output<typeof contentV4>

// Version 5: adds what kind of work the task is.
export const contentV5 = z.object({
  version: z.literal(5),
  title,
  status,
  updatedAt,
  summary,
  areas,
  related,
  pr,
  type,
  description,
})
export type ContentV5 = z.output<typeof contentV5>

// Version 6: adds when the task file was created.
export const contentV6 = z.object({
  version: z.literal(6),
  title,
  status,
  updatedAt,
  summary,
  areas,
  related,
  pr,
  type,
  createdAt,
  description,
})
export type ContentV6 = z.output<typeof contentV6>

// Version 7: adds tags, the lasting parts of the product a task is about, so
// work on one part can be grouped across features and years.
export const contentV7 = z.object({
  version: z.literal(7),
  title,
  status,
  updatedAt,
  summary,
  areas,
  related,
  pr,
  type,
  createdAt,
  tags,
  description,
})
export type ContentV7 = z.output<typeof contentV7>

// Version 8: adds the tasks that must be finished before this one can be
// worked on, so chains of tasks that depend on each other are recorded in
// the frontmatter, not only in prose.
export const contentV8 = z.object({
  version: z.literal(8),
  title,
  status,
  updatedAt,
  summary,
  areas,
  related,
  pr,
  type,
  createdAt,
  tags,
  blockedBy,
  description,
})
export type ContentV8 = z.output<typeof contentV8>

// Every version's schema, oldest first.
export const VERSIONS = [
  contentV1,
  contentV2,
  contentV3,
  contentV4,
  contentV5,
  contentV6,
  contentV7,
  contentV8,
] as const

// A task file in any version, parsed.
export type AnyContent = z.output<(typeof VERSIONS)[number]>

// A task file in the latest version, parsed: what the rest of gittasker uses.
export type Content = ContentV8
