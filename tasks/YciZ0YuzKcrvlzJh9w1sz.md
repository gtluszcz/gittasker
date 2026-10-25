---
title: Set up a private GitHub repo as origin
version: 4
status: finished
updatedAt: 2026-10-25T11:16:24.960Z
summary: >-
  `origin` is the private GitHub repo gtluszcz/gittasker, and the default branch
  was renamed from `master` to `main`. Done directly on `main`, without a PR.
areas: [repo]
---

The repo has no remote yet. Create a **private** GitHub repository named
`gittasker` under the authenticated GitHub account and add it as `origin`.

- **Check first:** confirm `gh` is authenticated (`gh auth status`) and that
  no `gittasker` repo already exists on the account. If either fails, stop
  and ask; don't log in, rename, or reuse an existing repo on your own.
- **Before pushing:** check that nothing that shouldn't be public-facing is
  tracked (secrets, `.env` files with credentials, large build output). The
  repo is private, but pushing still sends everything in history. Report
  anything suspicious instead of rewriting history.
- **Create and connect:** create the repo as private with no README, license
  or `.gitignore` (the local history is the source), add it as `origin`, and
  push `master` with upstream tracking. Make `master` the default branch on
  GitHub.
- **Push only `master`.** Agent worktree branches (`worktree-agent-*`) stay
  local.
- **Docs:** `AGENTS.md` says "the maintainer commits directly to `master` (no
  remote yet)". Update it to say `origin` is the private GitHub repo, and
  whether agents may push (they may not unless told to; the maintainer
  pushes). If you work on a branch, this change reaches `origin` only after
  it is merged into `master` and pushed again; say so in your report.

Done when `git remote -v` shows the new repo as `origin`, `master` tracks
`origin/master` and is pushed, and the repo is private on GitHub.

## Report

### Summary

Done by the orchestrator directly on the main checkout, at the user's request.
`origin` is the private repo `gtluszcz/gittasker`; the local branch was renamed
from `master` to `main` (user's decision) and pushed as the default branch.

### What was done

- Renamed the local branch `master` → `main`.
- Created the private repo `gtluszcz/gittasker` with `gh` (no README, license
  or `.gitignore`), added it as `origin` and pushed `main` with upstream
  tracking.
- `AGENTS.md`: commits go to `main`; new **Remote** note (agents don't push or
  open PRs unless told to).
- `.claude/skills/orchestrating/SKILL.md`: `master` → `main`.

### Key findings

- `gh` was authenticated as `gtluszcz` with `repo` scope; no `gittasker` repo
  existed.
- History check: the only sensitive-looking file ever tracked is the deleted
  `packages/web/.env`, which held only `VITE_SERVER_HOST=localhost` and
  `VITE_SERVER_PORT=3000`. `.git` is 4 MB; no build output or
  `node_modules` in history.

### Decisions

- The definition says to push `master`; the user decided to rename it to
  `main` instead, so `main` is what was pushed and is the default branch.
- Local agent branches stay local, except the ones the user asks to open PRs
  for.
