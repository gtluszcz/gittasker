---
title: Bring AGENTS.md's testing conventions up to date
version: 5
type: chore
status: in_progress
updatedAt: 2026-11-02T18:27:39.402Z
summary: >-
  The Conventions section of AGENTS.md still says no tests exist yet,
  though every package now has Vitest tests; update it to describe how
  tests are written and run today.
related: [BplElNJemc9NMRKf3rJNI, U960ZmVbpr4Od7RTmpbqh]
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
