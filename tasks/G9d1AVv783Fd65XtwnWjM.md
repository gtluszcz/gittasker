---
title: Rerun a worker's checks only when there's a reason
version: 8
type: chore
status: in_progress
updatedAt: 2026-11-05T18:56:43.232Z
createdAt: 2026-11-05T18:53:24.266Z
summary: >-
  The orchestrating-tasks skill no longer has the orchestrator rerun the
  project's checks on every finished worker's branch and again on the
  main branch after every merge, since workers run them at the end of
  their work; it runs them only when something is suspicious or it
  knows the checks weren't run at the end of the work.
areas: [repo]
related: []
blockedBy: []
---

## Definition

### Goal

Make reviewing and merging a worker's PR quicker: today the
orchestrator runs the project's full checks again on the worker's
branch when it finishes, and again on the main branch after every
merge, which the user finds unnecessary, since the worker already ran
them at the end of its work.

### Context

- The `orchestrating-tasks` skill of the `gittasker` plugin has the
  orchestrator verify a finished worker before asking to merge: among
  other things, it runs the project's checks in the worker's worktree,
  without cached results. After the merge, its "Merging and cleanup"
  steps tell it to pull the main branch, delete the remote branch, then
  run the project's checks on the main branch ("If something broke, fix
  it or report it"), then remove the worktree and local branch.
- In this repo that's `yarn lint --force` and `yarn test --force` after
  every merge, on top of the same checks just run on the PR's branch.

### User's decisions

- "About running checks on main after merging, I don't think it's
  necessary; create a task to remove this rule from the skills."
- "The worker runs tests at the end of his work anyway; after merging,
  the tests should be run only if there's anything suspicious or the
  orchestrator knows that the checks have not been run at the end of
  the work."
- The orchestrator's own rerun of the checks on the worker's branch,
  before asking to merge, goes as well (the user's answer when asked).

### Behaviour

- **When a worker finishes,** the orchestrator still verifies it (the
  branch's commits, a clean worktree, the PR and its branch, the task's
  frontmatter, the key code, screenshots), but doesn't rerun the
  project's checks in the worker's worktree by default; it relies on
  the worker's report that they passed.
- After a merge, the orchestrator checks the PR is merged, pulls the
  main branch, deletes the remote branch and removes the worktree and
  local branch. It doesn't run the project's checks on the main branch
  by default.
- **At either point, it runs them only when there's a reason:**
  something is suspicious (about the work or the merge), or it knows the checks weren't run at the end of the
  work. The skill gives examples, such as: the merged result contains
  changes the checks never ran on (e.g. the branch was behind the main
  branch and merged without being brought up to date, or conflicts were
  resolved after the worker's last run, on GitHub or by the
  orchestrator); the worker's report doesn't say the checks passed, or
  says they failed or were skipped; the worker's last commits came after
  its last run; or the orchestrator itself changed something after the
  worker's checks. Before a merge it then runs them in the worker's
  worktree without cached results; if they fail, it fixes or reports
  it, as today.
- Unchanged: the checks workers run before finishing (they stay
  required), the rest of the verification, and everything else in the
  cleanup (including why `git branch -D` is safe).
- No other skill, nor `AGENTS.md`, tells the orchestrator to always
  rerun the checks; `AGENTS.md` today says "an orchestrator verifying a
  worker runs `yarn test --force`", which changes to follow the same
  rule (with `--force` when it does run them).

### Docs

- The `orchestrating-tasks` skill itself and `AGENTS.md`; validate the
  plugin with `claude plugin validate .` after editing.

### Done when

- The skills and `AGENTS.md` ask the orchestrator to run the checks,
  on a worker's branch or on the main branch, only in the cases above, the cleanup steps still read correctly (numbering,
  the reference to step 1), and `claude plugin validate .` passes.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

Started: reading the `orchestrating-tasks` skill and `AGENTS.md` to
change when the orchestrator reruns the project's checks.
