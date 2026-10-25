---
title: Make repo-relative links in task bodies open the file
version: 5
type: feature
status: backlog
updatedAt: 2026-10-25T14:30:02.776Z
summary: >-
  Links in task bodies with a repo-relative path (e.g.
  `packages/web/src/native.ts`) are plain text since task
  `nqRRFuqXSmSP0G758agEL`. Make them useful: how and where they open
  (editor, GitHub, Finder) is still to be decided with the user.
areas: [web, app]
related: [nqRRFuqXSmSP0G758agEL]
---

A follow-up of task `nqRRFuqXSmSP0G758agEL`. Since then,
`packages/web/src/components/Markdown.tsx` turns every link that isn't an
absolute `http:`, `https:` or `mailto:` URL into plain text, so a link such
as `[native.ts](packages/web/src/native.ts)` in a task body leads nowhere.

**Open questions for the user** (to settle before the work starts):

- **Where should a link open?** Options: the file in the system's default
  app or editor (Electron only, `shell.openPath`; the browser build can't
  open local files), the file on GitHub (needs the repo's GitHub URL, see
  task `ReocIPu3XYnBBNTCOlF5g`, and a branch), or showing it in Finder.
- **Which worktree?** A task can come from any worktree (the dialog shows
  which); a relative path probably resolves against that worktree's root.
- **What the browser build does** if the answer is Electron-only.

**Out of scope:** links in other places than task bodies.

Done when: to be written once the questions above are answered.
