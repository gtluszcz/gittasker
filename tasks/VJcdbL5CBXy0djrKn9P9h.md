---
title: Fix yarn test replaying cached passes after changes in other packages
version: 6
type: fix
status: in_progress
updatedAt: 2026-11-03T08:30:10.067Z
createdAt: 2025-11-20T09:19:47.000Z
summary: >-
  Turbo's test cache for a package only looks at that package's own files,
  so after a change in server or filesystem, yarn test can replay an old
  pass for web or app, whose tests import that code. Make a change in a
  package rerun the tests of every package that depends on it, as
  P5FmWx85whZBIba8EOFTY did for lint.
areas: [repo]
related: [P5FmWx85whZBIba8EOFTY, ajrIQKbsCOzfZ3ewF8rCO]
---

## Definition

### Goal

`yarn test` is one of the project's checks before finishing, so a
cached result must never hide a failure caused by a change elsewhere in the
monorepo. Today it can, and the docs work around it by telling agents to
use `yarn test --force`.

### Context

- `yarn test` runs each package's tests through Turbo, which replays a
  package's cached result while that package's inputs are unchanged. The
  test task's inputs today are only the package's own files.
- The web and app tests import code from server (and server from
  filesystem), so a breaking change in server can leave web's and app's
  test results replayed as passes. Found by ajrIQKbsCOzfZ3ewF8rCO, which
  documented `--force` as the workaround.
- P5FmWx85whZBIba8EOFTY fixed the same gap for `yarn lint`: a change in a
  package now changes the lint cache key of every package that depends on
  it (and changes to shared config change all of them), while the lints
  still run in parallel. The test task should get the same treatment, in
  the same style.

### Behaviour

- After a change to a package's files, `yarn test` reruns that package's
  tests and those of every package that depends on it, directly or not;
  packages unaffected by the change still replay from the cache.
- A change to shared configuration the tests use (e.g. the shared
  tsconfig or the root Vitest config) reruns every package's tests.
- Tests still run in parallel across packages, and a failing package
  doesn't stop the others from running.
- `yarn test --force` still reruns everything.
- `AGENTS.md` no longer presents `--force` as needed to catch changes in
  other packages; it may still mention it for rerunning everything.

### Out of scope

- ESLint's own `--cache` missing type-aware problems caused by changes to
  imported files (a separate follow-up from P5FmWx85whZBIba8EOFTY).

### Docs

- `AGENTS.md`'s notes on running tests and on Turbo's caches match the new
  behaviour.

### Done when

- With a warm cache, a breaking change in server makes `yarn test` rerun
  and fail the affected web or app tests; the report shows it, and the
  change is reverted. A change in web alone reruns only web's tests.
- `yarn lint` and `yarn test` pass.
