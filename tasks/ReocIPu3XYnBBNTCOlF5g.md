---
title: Link the task dialog's PR row to the pull request on GitHub
version: 5
type: feature
status: backlog
updatedAt: 2026-10-25T14:30:02.776Z
summary: >-
  Make the task dialog's PR row (`#16`) a link to the pull request on
  GitHub, opened with `window.native.openExternal`. The web doesn't know
  the repo's GitHub URL yet, so the server has to send it, derived from
  the `origin` remote.
areas: [server, web]
related: [nqRRFuqXSmSP0G758agEL, Co5BnM6xPicm38k8BWrO0]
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
