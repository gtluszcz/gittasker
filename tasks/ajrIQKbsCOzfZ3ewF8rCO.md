---
title: Bring AGENTS.md's testing conventions up to date
version: 5
type: chore
status: finished
updatedAt: 2026-11-02T18:30:09.315Z
summary: >-
  AGENTS.md's stale "no tests exist yet" line is replaced by two
  Conventions items, checked against the repo: Tests (Vitest in
  filesystem, server, web and app, src/<module>.vi.test.ts next to the
  code, logic only with no DOM, the web's TZ pinned to Europe/Warsaw) and
  Running tests (yarn test through Turbo, one package or file, --force,
  and that Turbo's cache ignores changes in other packages).
related: [BplElNJemc9NMRKf3rJNI, U960ZmVbpr4Od7RTmpbqh]
pr: 29
---

## Definition

### Goal

Agents read `AGENTS.md` before working. Its testing convention says "No
tests exist yet", which is wrong and may lead agents to skip writing
tests.

### Context

- The Conventions section's Tests item says tests are `*.vi.test.ts`, run
  by Vitest, that no tests exist yet, and that packages use
  `--passWithNoTests`.
- Tests now exist in every package (server, filesystem, web, app). Recent
  tasks added tests for pure logic (e.g. the board's grouping and
  filters) and pinned the web tests' time zone. Workers noted the stale
  line as a follow-up (BplElNJemc9NMRKf3rJNI and later).

### Behaviour

- The Tests item describes the situation as it is when the task is done:
  where tests live and how they're named, how to run them (`yarn test`,
  and `--force` to skip Turbo's cache), and what is expected of new work
  (test pure logic; no UI tests, if that's still the case).
- Every fact in it is checked against the repo (e.g. whether
  `--passWithNoTests` is still used and still needed, and the web's
  pinned time zone); nothing is copied from this definition unchecked.
- Nothing else in `AGENTS.md` changes, unless another statement about
  tests elsewhere in it is also wrong; fix those too and list them in the
  report.

### Done when

- `AGENTS.md` no longer claims there are no tests, and its testing
  convention matches the repo.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

The Conventions section of `AGENTS.md` no longer claims there are no
tests. Its Tests item now describes the tests as they are, and a new
Running tests item covers the commands and Turbo's cache. `yarn lint` and
`yarn test --force` pass. PR #29.

### What was done

- Replaced the Tests item with: which packages have tests (`filesystem`,
  `server`, `web`, `app`; not `eslint` or `tsconfig`), where tests live and
  how they're named (`src/<module>.vi.test.ts`, the only pattern the
  per-package Vitest configs include, so `.tsx` tests would never run),
  that they test logic, not UI (Node, no DOM, no rendered components),
  what the web tests cover, that the `Task` watcher and `checkOpenPath`
  tests use real temporary folders, that new logic comes with tests, and
  the web config's pinned `TZ` (`Europe/Warsaw`).
- Added a Running tests item: `yarn test` runs each package's `test`
  script (`vitest run --project <package> --passWithNoTests`) through
  Turbo; one package with `yarn workspace @monorepo/<pkg> test`, one file
  with `npx vitest run src/<file>.vi.test.ts` in the package; Turbo's
  cache and `yarn test --force`.
- Checked the other test statements in `AGENTS.md` (the orchestrator's
  `yarn test --force`, `githubUrl.vi.test.ts`, `checkOpenPath` being
  tested, the board grouping and filter tests' made-up fields, the pinned
  `TZ` in the Day field's description, the new-package checklist, the
  `npx vitest` worktree gotcha): all still correct, so nothing else
  changed.

### Key findings

- **Turbo's test cache ignores other packages.** `turbo.json`'s `test`
  task has no `dependsOn` or `inputs`, so a package's hash covers only its
  own files. Checked with `yarn turbo run test --dry=json`: appending a
  line to a `server` source changed only `server`'s hash; `web`'s and
  `app`'s stayed the same, although `web` tests import `server`'s wire
  types and `app`'s `checkOpenPath` test imports `server`'s
  `describeProject`. So after a change in `server` (or `filesystem`), a
  plain `yarn test` can replay a stale pass for `web` or `app`. Documented
  in the Running tests item; `--force` avoids it.
- `--passWithNoTests` is still in all four `test` scripts but is no longer
  needed: every package with a `test` script has tests. It still helps a
  new package copied from a sibling (the new-package checklist) before its
  first test.
- The web's Vitest config merges `vite.config.ts`, which defaults
  `WEB_TARGET` to `browser` under Vitest, so web tests need no target.

### Decisions

- Split the item in two (Tests: how tests are written; Running tests: how
  they're run), to keep each short like the other Conventions items. Both
  stay in the Conventions list, and nothing outside the testing statements
  changed, so merges with the parallel lint and task-card work stay easy.
- Stated "New logic comes with tests" as the expectation (every recent
  task added tests for its pure logic) and that there are no UI tests,
  as a fact about the setup rather than a rule.
- Left the README's Testing section alone: it's still correct, and the
  task is about `AGENTS.md`.

### Follow-ups

- Make Turbo's test cache account for other packages' changes (e.g.
  `dependsOn: ["^test"]` or `inputs` covering the imported packages), or
  decide that `--force` is enough. Not changed here (no code changes).
- Decide whether to drop `--passWithNoTests` from the four `test` scripts
  now that each has tests (keeping it only helps a freshly copied package).
