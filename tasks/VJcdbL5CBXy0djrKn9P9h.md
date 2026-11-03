---
title: Fix yarn test replaying cached passes after changes in other packages
version: 6
type: fix
status: finished
updatedAt: 2026-11-03T08:33:54.689Z
createdAt: 2025-11-20T09:19:47.000Z
summary: >-
  Turbo's test task now depends on the transit task, like lint, so a
  change in a package reruns the tests of every workspace package that
  depends on it (web's change reruns app too, which lists web), and the
  root Vitest config and shared tsconfig rerun all of them. yarn test
  also passes --continue=dependencies-successful, so one package's
  failure no longer cancels the others. AGENTS.md updated.
areas: [repo]
related: [P5FmWx85whZBIba8EOFTY, ajrIQKbsCOzfZ3ewF8rCO]
pr: 36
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

## Report

### Summary

`yarn test` now reruns a package's tests when a workspace package it
depends on changes, the same way `yarn lint` does since
P5FmWx85whZBIba8EOFTY, and a failing package no longer cancels the
others. `yarn lint --force` and `yarn test --force` pass.

### What was done

- Turbo's `test` task now depends on the existing `transit` task, so its
  cache key covers the files of every workspace package the package
  depends on, directly or not (including the shared tsconfig package),
  and lists the root Vitest config as an extra input.
- The root `test` script runs Turbo with
  `--continue=dependencies-successful`.
- `AGENTS.md`: the Running tests item describes the new cache behaviour
  (it no longer says changes in other packages don't count); the Gotchas
  item on Turbo's lint cache now covers both caches. The orchestrator's
  `yarn test --force` rule is kept: it's about not trusting a worker's
  replayed results, not about this gap.

### Key findings

- Before this change, a failing package's tests also **cancelled** the
  other packages' tests still running (Turbo's default `--continue=never`):
  in the first probe below, without the flag, `app`'s tests were killed
  when `web`'s failed (`Tasks: 2 successful, 4 total`). The definition
  asks that a failure not stop the others, hence the flag.
- Probes, each on a warm cache and reverted afterwards (none committed):
  - Breaking `isFinalCloseCode` in `server` (every close code final):
    `filesystem` replayed from cache; `server`, `web` and `app` reran;
    `web` failed ("reconnects a second after the connection drops"),
    `app` still ran and passed, exit code 1. Reverting it brought back
    the original hashes: all four replayed from cache.
  - A comment added in `web` only: `filesystem` and `server` replayed;
    `web` and `app` reran.
  - A comment in `filesystem`: all four reran.
  - A change to the root Vitest config, or to the shared tsconfig's
    `base.json`: all four reran.
- Turbo only schedules `test` in packages with a `test` script, so the
  `eslint` and `tsconfig` packages add no test tasks (their `transit` is
  a no-op).

### Decisions

- A change in `web` also reruns `app`'s tests, because `app` lists `web`
  in its `package.json` (its preload uses the web's `Native` type, and
  its build copies the web build). This follows the definition's
  Behaviour (every package that depends on the changed one) and the lint
  cache, over the Done when's "reruns only web's tests"; excluding it
  would need a per-package Turbo config naming dependencies by hand,
  which goes stale. `filesystem` and `server` still replay.
- `--continue=dependencies-successful` rather than `always`: the only
  dependencies are the script-less `transit` tasks, so both behave the
  same today, and this one won't run a task whose real dependency failed
  if one is ever added.

### Follow-ups

- `yarn lint` has the same cancel-on-first-failure behaviour (Turbo's
  default); it could get `--continue=dependencies-successful` too, so one
  package's lint errors don't hide another's.
