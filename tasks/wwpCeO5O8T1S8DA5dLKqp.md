---
title: Type task content per format version
version: 1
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
