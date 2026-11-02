---
title: Fix yarn lint skipping the type check of the web package and the root
version: 5
type: fix
status: in_progress
updatedAt: 2026-11-02T18:27:44.779Z
summary: >-
  yarn lint's TypeScript step type-checks nothing in the web package and in
  the repo root, because their tsconfig only references other configs, so
  type errors pass lint and are caught only by the web build. Make lint
  fail on a type error there, as it does in the other packages.
areas: [web, repo]
related: [U960ZmVbpr4Od7RTmpbqh]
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
