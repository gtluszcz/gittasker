---
title: Fix yarn lint skipping the type check of the web package and the root
version: 5
type: fix
status: finished
updatedAt: 2026-11-02T18:34:21.867Z
summary: >-
  yarn lint now type-checks the web package and the root with
  `tsc -b --noEmit` (their references-only tsconfig made `tsc -p` check
  nothing), and Turbo's lint hash now covers the workspace packages a
  package depends on (a script-less `transit` task) plus the root ESLint
  config and the ESLint config package, so a cached lint can't hide a
  type error caused elsewhere. Deliberate errors in a web source file, a
  web config and a root file each fail `yarn lint --force`.
areas: [web, repo]
related: [U960ZmVbpr4Od7RTmpbqh]
pr: 31
---

## Definition

### Goal

`yarn lint` is the project's check before finishing, so it must catch type
errors everywhere. Today it silently doesn't in two places.

### Context

- Each package's `lint` runs a TypeScript check (`tsc -p tsconfig.json
  --noEmit`) and ESLint; the root has the same pair for files outside the
  packages.
- In the web package and in the repo root, `tsconfig.json` is a
  "solution" config: no files of its own (`"files": []`), only
  `references` to other configs. `tsc -p` on such a config checks nothing
  and exits 0. The other packages' configs list their files, so their
  check works.
- Found while working on U960ZmVbpr4Od7RTmpbqh: a type error passed
  `yarn lint` and was caught only by the web's build (`build:browser`,
  which runs `tsc -b`, building the references).

### Behaviour

- A type error in any of the web package's source or config files makes
  `yarn lint` fail, naming the error, the same as in the other packages.
- The same for the files the root's TypeScript check covers.
- With no type errors, `yarn lint` passes as before, and isn't noticeably
  slower. It doesn't write build output into the repo (or, if `tsc -b`
  writes build info, that output is ignored by git and harmless).
- The web build and the dev servers behave as before.
- If fixing the check reveals existing type errors, fix them in this task.

### Docs

- If how the TypeScript check runs changes in a way contributors should
  know (e.g. a different command per package), `AGENTS.md` says so.

### Done when

- Introducing a deliberate type error in a web source file, in a web
  config file and in a root-level file each makes `yarn lint` fail; the
  report shows this, and the deliberate errors are removed.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

`yarn lint` now type-checks the web package and the root: both run
`tsc -b --noEmit`, which checks every config their `tsconfig.json`
references. Turbo's `lint` cache now also re-runs a package's lint when a
workspace package it depends on, the root ESLint config or the shared
ESLint configs change, so a cached result can't hide a new type error.

### What was done

- Web `lint:ts` and the root's `lint:root:ts` changed from
  `tsc -p tsconfig.json --noEmit` (a no-op on a references-only config) to
  `tsc -b --noEmit`, the same check the web build's `tsc -b` runs.
- The root's referenced config sets `tsBuildInfoFile` under
  `node_modules/.tmp`, as the web's configs already did, so `tsc -b`
  doesn't write a `.tsbuildinfo` into the repo root.
- `turbo.json`: a `transit` task (no script, `dependsOn: ["^transit"]`)
  that `lint` depends on, Turbo's documented pattern for tasks that read
  their dependencies' sources but can run in parallel; and `lint` inputs
  `$TURBO_DEFAULT$` plus the root `eslint.config.ts` and the ESLint config
  package's sources.
- `AGENTS.md` (Gotchas) explains both; README's Linting line says lint
  runs the TypeScript check too.
- No existing type errors surfaced in the web or root files.

### Key findings

- Proof the old check was a no-op: with a deliberate error in a web source
  file, the old `yarn workspace @monorepo/web lint:ts` exited 0.
- The fix, each run as `yarn lint --force` with one deliberate error
  (`export const deliberateTypeError: number = 'not a number'` appended),
  then removed:
  - web source file: `@monorepo/web:lint: src/repoLink.ts(44,14): error
    TS2322: Type 'string' is not assignable to type 'number'.` →
    `Failed: @monorepo/web#lint`, exit 2.
  - web config file: `@monorepo/web:lint: vite.config.ts(35,14): error
    TS2322: Type 'string' is not assignable to type 'number'.` →
    `Failed: @monorepo/web#lint`, exit 2.
  - root-level file: `//:lint:root: vitest.config.ts(15,14): error TS2322:
    Type 'string' is not assignable to type 'number'.` →
    `Failed: //#lint:root`, exit 1.
- **Turbo's cache could hide cross-package type errors** before this
  change: `lint` had no `dependsOn` and default inputs, so a package's
  lint hash covered only its own folder. With `--dry=json`, changing
  the server's wire types left the web's lint hash unchanged, so a warm
  cache would replay a passing web lint after a server change that
  breaks the web. The same held for the shared tsconfig package and the
  root ESLint config. After the change, the dry-run hashes show: a server
  change re-hashes server, web and app lint; a filesystem change
  re-hashes filesystem, server, web and app; a change to the shared
  tsconfig or the root ESLint config re-hashes every package. A real run
  with a warm cache: renaming a field of the server's `ProjectDto` made
  `yarn turbo run lint --filter=@monorepo/web` a cache miss that failed
  with four type errors in the web.
- `lint` has no `outputs`, which is right: it produces nothing to replay
  but logs. The `.tsbuildinfo` files and ESLint's `.eslintcache` are
  tools' own caches in gitignored places, not Turbo outputs. The root
  task `//#lint:root` already hashes the whole repo.
- `tsc -b` never reuses its `.tsbuildinfo` here: with `noEmit` in the
  configs it reports "output file … does not exist" and re-checks on every
  run (the web build has always done this too). So there's no stale
  incremental state, and the cost is one full check, about 1–2 s for the
  web; `yarn lint --force` takes about 5 s in all.
- The other packages' `lint:ts` cover their files: for app, eslint,
  filesystem and server, `tsc --listFilesOnly` includes every tracked
  `.ts`/`.tsx` file of the package (no includes, so TypeScript takes the
  whole folder). With the fix, the web's two configs cover all of `src`
  and both `*.config.ts`, and the root's covers both root-level `.ts`
  files (`eslint.config.ts`, `vitest.config.ts`).
- Every workspace import (app → server, web; server → filesystem; web →
  server) is declared in the importing package's `package.json`, which the
  `transit` task relies on.

### Decisions

- `tsc -b --noEmit` rather than one `tsc -p` per referenced config: it
  follows the references, so a config added to `references` later is
  checked without touching the script, and it matches the web build.
  `--noEmit` is redundant with the configs' `noEmit` but guards against
  emitting if a config ever drops it.
- Fixed the Turbo hashing gap in this task, since the orchestrator asked
  that the cache can't hide type errors: the `transit` pattern keeps the
  packages' lints parallel (unlike `dependsOn: ["^lint"]`, which would
  serialize them and fail a package for its dependency's lint errors).
  ESLint's config package is added through `inputs`, because packages
  don't list `@monorepo/eslint` as a dependency (they use it through the
  root `eslint.config.ts`).

### Follow-ups

- `test` has the same Turbo hashing gap: web and app tests import the
  server's code, so a cached test result can survive a breaking server
  change. The same `transit` dependency would fix it.
- ESLint's `--cache` keys on each file's content, so type-aware rules on
  an unchanged file aren't re-run when a file it imports changes. Type
  errors are still caught by `tsc`, but a type-aware lint finding can be
  missed until the file is touched or `.eslintcache` is removed.
