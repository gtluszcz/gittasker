---
title: Link the task dialog's PR row to the pull request on GitHub
version: 5
type: feature
status: finished
updatedAt: 2026-10-25T16:25:35.478Z
summary: >-
  The task dialog's PR row links to `<githubUrl>/pull/<pr>` through
  `window.native.openExternal` (plain text without a GitHub `origin`).
  The snapshot's `ProjectDto` has a new `githubUrl: string | null`, from
  `projectGithubUrl` (`server/src/projectInfo.ts`, the `origin` remote)
  and the reusable, tested `githubUrl(remote)` in `server/src/githubUrl.ts`
  (no Node imports; github.com only).
areas: [server, web]
related: [nqRRFuqXSmSP0G758agEL, Co5BnM6xPicm38k8BWrO0]
pr: 22
---

A follow-up of task `nqRRFuqXSmSP0G758agEL`, which added
`window.native.openExternal(url)` and left this out of scope.

**Today:** the task dialog (`packages/web/src/components/TaskDialog.tsx`,
`TaskFields`) shows a task's `pr` as plain text, `#16`. Nothing on the
page knows which GitHub repo the number belongs to: `ProjectDto`
(`packages/server/src/messages.ts`) has only `id` and `name`, built by
`describeProject` in `packages/server/src/projectInfo.ts`.

**What to do:**

1. **The repo's web URL on the server.** Read the `origin` remote of the
   project (`git remote get-url origin`) and, when it is a GitHub remote
   (`git@github.com:owner/repo.git`, `https://github.com/owner/repo(.git)`,
   `ssh://git@github.com/owner/repo.git`), turn it into
   `https://github.com/owner/repo`. Send it in the `snapshot`'s
   `ProjectDto` as a new field, e.g. `githubUrl: string | null` (`null`
   with no `origin` or a remote that isn't GitHub). My default: only
   `origin`, only github.com; other hosts are a later task.
2. **The link in the dialog.** When `githubUrl` isn't `null`, the PR row is
   a link to `<githubUrl>/pull/<pr>` that opens through
   `window.native.openExternal`, like the links in `Markdown.tsx` (keep the
   `href`, prevent the default). Otherwise it stays plain text.
3. Tests for the URL conversion (`*.vi.test.ts`).

**Out of scope:** other git hosts, links anywhere else (cards, ids).

**Docs:** `AGENTS.md`: `ProjectDto`'s new field where the snapshot and the
dialog's PR row are described.

Done when:

- In a project whose `origin` is on GitHub, the dialog's PR row opens the
  pull request in the system browser (Electron) or a new tab (browser).
- Without a GitHub `origin`, the row is plain text, as today.
- The URL conversion is tested for the remote forms above.
- `yarn lint`, `yarn test` and the web's type check
  (`npx tsc -p tsconfig.app.json --noEmit` in `packages/web`) pass.

## Report

### Summary

Done. The server now sends `ProjectDto.githubUrl`, read from the
project's `origin` remote, and the task dialog's PR row links to
`<githubUrl>/pull/<pr>` through `window.native.openExternal`; without a
GitHub `origin` the row stays plain text.

### What was done

- `packages/server/src/githubUrl.ts`: `githubUrl(remote)`, the one
  conversion from a git remote to `https://github.com/owner/repo` (or
  `null`). No Node imports, so the web can import it too (task
  `EBD8HDMat3L6TySDoRLoC` may reuse it). Accepts scp-like
  (`git@github.com:owner/repo.git`, with any user or none), and
  `https`/`http`/`ssh`/`git`/`git+ssh` URLs with an optional user, port,
  `.git` and trailing slash; host matched case-insensitively.
- `packages/server/src/githubUrl.vi.test.ts`: the remote forms from the
  definition and more, plus the `null` cases (other hosts, look-alike
  hosts such as `github.com.evil.example`, deeper paths, local paths).
- `packages/server/src/projectInfo.ts`: `projectGithubUrl(path)` runs
  `git remote get-url origin` (with `execFileSync`, stderr captured) and
  returns `null` when it fails. `describeProject` now returns
  `Pick<ProjectDto, 'id' | 'name'>`, so the projects router doesn't run
  the extra git command.
- `packages/server/src/messages.ts`: `ProjectDto.githubUrl: string | null`.
- `packages/server/src/projectRegistry.ts`: fills it in when the watcher
  starts.
- `packages/web/src/components/TaskDialog.tsx`: new `githubUrl` prop,
  passed to `TaskFields`; the PR row is a `PullRequest` component, an
  `<a>` with the `href` kept (`target="_blank"`, `rel="noreferrer"`) whose
  click is prevented and goes to `window.native.openExternal`, as in
  `Markdown.tsx` (left untouched). Styled `text-system-blue`, underline on
  hover, focus ring like the dialog's other controls.
- `packages/web/src/pages/Dashboard.tsx`: passes `project.githubUrl`.
- `packages/web/src/projectStore.vi.test.ts`: the fixture project gets
  `githubUrl: null`.
- `AGENTS.md`: the snapshot's `ProjectDto`, `projectGithubUrl` /
  `githubUrl` under "Project id", and the dialog's PR row.

### Key findings

- Checked by hand with `tsx`: `projectGithubUrl` on this repo gives
  `https://github.com/gtluszcz/gittasker`, and on `/tmp` (not a repo)
  `null`.
- The app wasn't run in a browser or Electron; the link's click path is
  the same code as the Markdown links from `nqRRFuqXSmSP0G758agEL`.

### Decisions

- The URL is read once, when the registry starts watching a project, not
  on every snapshot: a changed `origin` shows after the project is watched
  again (a page reload). Cheap and enough for a remote that rarely changes.
- `githubUrl` lives in its own Node-free file in `server` rather than in
  `projectInfo.ts` (which imports Node), so the web can reuse it.
- Credentials in an `https://user:token@github.com/...` remote are dropped
  by the conversion; only `owner/repo` reaches the web.
- The link is written in `TaskDialog.tsx` instead of sharing a component
  with `Markdown.tsx`, to keep `Markdown.tsx` untouched (the orchestrator's
  instruction).

### Follow-ups

- Other git hosts (GitLab, self-hosted GitHub) and remotes other than
  `origin` (out of scope by the definition).
- A shared external-link component for `Markdown.tsx` and the PR row, if
  a third place needs one.
