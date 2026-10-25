---
title: Type task content per format version
version: 4
status: finished
updatedAt: 2026-10-25T11:16:24.960Z
summary: >-
  Each task file format version has its own type and parser, and typed one-step
  migrations run in memory up to the latest version.
areas: [filesystem]
related: [de1uvGTQfn6godimdDGpo]
---

Rework the task parser in `packages/filesystem/src/content.ts` (added by task
`de1uvGTQfn6godimdDGpo`) so every task file format version has its own type,
and migrations go from one typed version to the next.

Today the migrator works on an untyped `RawContent` (a frontmatter record plus
the body), and only the final result is typed. Replace that with:

- `GenericContent = { version: number }`: what every version has in common.
- One type per format version, each conforming to `GenericContent`, starting
  with `ContentV1 = { version: 1; title: string; description: string }`.
  (`satisfies` only works on values; enforce the constraint at the type level,
  e.g. with a helper that requires `T extends GenericContent`.)
- `Content`: an alias for the latest version's type (now `ContentV1`).
- Parsing: read the frontmatter and body, read `version`, then validate the
  data against that version's type (e.g. `parseV1`). Errors stay as today:
  `Content | Error`.
- Migration: one typed function per step (`ContentV1 → ContentV2`, and so on),
  applied one by one up to the latest version. Adding a format version should
  mean adding a type, a parser for it and one migration, and the compiler
  should catch a missing step. Migration stays in memory only.

Behaviour for version 1 files must not change: same `Content` fields, same
error messages where possible, and the existing tests keep passing. Update the
migration tests to use typed made-up versions.

Done when the parser works as above, `yarn lint` and `yarn test` pass, and the
report is filled in.

## Report

### Summary

Done. Every task file format version now has its own type, each version is
parsed by its own parser, and migrations are typed one-step functions
(`ContentV1 → ContentV2`, …) applied in memory up to the latest version.
Behaviour for version 1 files is unchanged. `yarn lint` and `yarn test` pass.

### What was done

- `packages/filesystem/src/content.ts`:
  - `GenericContent = { version: number }` and the helper
    `ContentVersion<T extends GenericContent> = T`, which rejects a version
    type that doesn't conform.
  - `ContentV1 = ContentVersion<{ version: 1; title: string; description:
    string }>`.
  - `Versions = [ContentV1]`: the ordered list of all versions (element
    `n - 1` has `version: n`). `Content = Latest<Versions>`.
  - `Parsers<Vs>`: a tuple with one `(raw: RawContent) => Vs[K] | Error` per
    version. `Migrations<Vs>`: a tuple with one `(content: Vs[n]) =>
    Vs[n + 1]` per step, built recursively from `Vs`, so a missing or
    mistyped step is a compile error. `Format<Vs> = { parsers; migrations }`.
  - `parseV1(raw)`: the former `validate`, now returning `ContentV1`; same
    error messages.
  - `PARSERS = [parseV1]`, `MIGRATIONS = []`, `FORMAT`.
  - `parseWith(text, format)`: `parseRaw` (frontmatter + body + version, as
    before), then the parser for the declared version, then `migrate`.
    `parseContent(text) = parseWith(text, FORMAT)`.
  - `migrate<Vs>(content: Vs[number], migrations: Migrations<Vs>):
    Latest<Vs> | Error`. Latest version is `migrations.length + 1`. Errors as
    before: `Unknown version: n`, `Migration from version n failed: …`,
    `Migration from version n produced version m` (a runtime guard against
    casts).
  - Removed `validate` and the unused `LATEST_VERSION`. `RawContent` stays,
    but only as parser input.
- `packages/filesystem/src/content.vi.test.ts`: the `parseContent` tests are
  unchanged. The migration tests use a typed made-up history
  (`[OldV1, OldV2, OldV3]`); new tests for `parseWith` (per-version parser +
  migration, unknown version, parser error) and `@ts-expect-error` checks that
  a missing or wrongly typed step does not compile.

### Adding a format version

1. `type ContentV2 = ContentVersion<{ version: 2; … }>`.
2. `Versions = [ContentV1, ContentV2]` (now `Content` is `ContentV2`).
3. Write `parseV2` and add it to `PARSERS`.
4. Write `migrateV1toV2(content: ContentV1): ContentV2` and add it to
   `MIGRATIONS`.

Steps 3 and 4 are enforced by the compiler once step 2 is done.

### Decisions

- Versions are a tuple type rather than a `{ 1: ContentV1, … }` record: tuple
  lengths make a missing parser or migration a compile error, and
  `Migrations<Vs>` can pair each version with the next without number
  arithmetic in types.
- The ordering rule (element `n - 1` has `version: n`) is not checked at the
  type level; the literal `version` in each type plus the runtime
  "produced version" check cover it well enough.
- Inside `migrate` and `parseWith` the tuples are cast to plain arrays of
  functions; the step-by-step typing can't be expressed in a loop.
- Migrations signal failure by throwing (caught and turned into an Error),
  not by returning `Error`, which keeps their signature a plain
  `ContentVn → ContentVn+1`.
- `server/src/messages.ts` `TaskContentDto.version` stays `number`;
  `ContentV1` is assignable to it.

### Follow-ups

- The skill (`.claude/skills/task-files/SKILL.md`) could mention where to add
  a new format version (see "Adding a format version" above).
