---
name: working-on-tasks
description: How to work on a gittasker task you own — the task branch, status, keeping the report and frontmatter current, open questions, follow-ups, committing and pushing. Use whenever you start, continue or finish work on a task in tasks/, whether the user or an orchestrator agent gave it to you.
---

# Working on a task

You own exactly one task at a time: the one your manager gave you. Your
manager is whoever gave you the task:

- **the user**, when you work alone in the project (one agent at a time), or
- **an orchestrator agent** that started you in your own worktree (the
  `orchestrating-tasks` skill); then the user talks only to it, and your
  questions go to it.

Read the `task-files` skill first: it has the format, and the rules for
`updatedAt`, `summary` and the other fields.

## Before you start

Check your task's `blockedBy` (`task-files` has the query that lists the
blockers with their statuses). If any blocker isn't `finished`, the task
isn't ready: tell your manager which ones are open, and don't start
unless they tell you to. `related` tasks don't block; read them for
context when they help.

## Your branch

A worker agent works on the branch **`tasks/<task id>`** (e.g.
`tasks/V1StGXR8Z5jdHi6BmyT0a`), one branch per task, so anyone can find a
task's work, and its task file, by the task's id.

- Your orchestrator creates your worktree, already on that branch, before
  it starts you, and gives you its path. `cd` there first and work only
  in that folder: never edit or commit in the checkout you were started
  in. If your tool doesn't keep the folder from one command to the next,
  give the worktree as each command's working folder, and use paths
  inside it for every read and edit.
- Before your first commit, check you're on it (`git branch
  --show-current`). If you aren't, stop and ask your manager; never
  rename or create a branch yourself.
- The task's pull request is opened from this branch.
- When you work on any other branch, because your manager or the
  project's rules have you work there (a lone agent on the main branch,
  for example), stay on it: don't create a task branch on your own. The
  pushing rules differ there (below, "Committing and pushing").

## While you work

- **Edit only your own task file.** Never touch other task files, even to
  fix a typo; other agents own them, and editing them causes conflicts
  between worktrees. (When you also manage the tasks, as a lone agent does,
  `managing-tasks` says when you may edit others.)
- **Don't rewrite the definition.** If it's wrong or unclear, note it under
  Open questions and tell your manager.
- **The definition says what the product should do, not how**
  (`managing-tasks`). Read the current code and decide the implementation
  yourself. If an older definition names files or steps that no longer
  match the code, follow the behaviour it asks for, not the steps, and
  note the mismatch in the report.
- **Keep the status current**: set `status: in_progress` when you start and
  `status: finished` when the work is done. If your task is version 2 to
  7, upgrade it to version 8 in that first edit (`task-files`). A version
  1 task has no status; leave its frontmatter alone.
- **Any work on a task means `in_progress`**, also on a task that's
  already `finished`. When you go back to fix something in its work
  (review feedback, a failing check, a mistake you found), first set
  `status: in_progress` and commit, then do the fix, update the report and
  the `summary`, and set `status: finished` again when it's done. The
  dashboard must never show a task as finished while someone is changing
  its work.
- **Keep the report current while you work**, not only at the end. Update
  it after each meaningful step (a finding, a decision, a finished piece of
  work), so the dashboard shows real progress and the next agent can pick
  up if you stop.
- **Keep the frontmatter accurate**: rewrite `summary` when the work changes
  direction, and when you finish, so it says what came out of the task.
  Check `type`, `tags`, `areas`, `related` and `blockedBy` too. A tag
  that isn't in use yet needs the user's approval (`managing-tasks`,
  "Choosing tags"): ask your manager for it, and leave it out until it's
  approved. When you open a PR, add its number as `pr`, and commit and
  push that too.
- **Set `updatedAt` on every edit** of the file, report updates included.
- **Continuing a relay:** if you took over from a previous agent, the report
  already has content. Build on it: add what you did and update what
  changed. Don't erase earlier findings; mark them outdated if they no
  longer hold.

## Questions and decisions

- Small, reversible choices you make yourself, and record under Decisions.
- A decision that matters (design, scope, anything costly to undo, anything
  the project's rules reserve for the user): write it under Open questions
  with your recommended answer, and ask your manager before going on.
- **Never cancel your own task.** If you think it should be cancelled, say
  so under Open questions and ask your manager.

## The report

Report template (drop sections that would be empty):

```markdown
## Report

### Summary

Two or three sentences: where the task stands and what changed.

### What was done

- Concrete changes, by what they do (the PR has the diff).

### Key findings

- Things you learned that aren't obvious from the code or the diff.

### Decisions

- Choices you made and why, including options you rejected.

### Open questions

- Things you need your manager to decide.

### Follow-ups

- Work you found that is out of scope for this task.
```

Write for the next agent and for the user reading the dashboard: be
specific about behaviour, decisions and commands, and don't pad. Don't
point to files in the repo; when the exact code matters, use a GitHub
permanent link (`task-files`, "Pointing to code and files").

## Follow-up work

Work you find that is out of scope goes under Follow-ups. Create a task file
for it only when your manager has allowed you to; then follow
`managing-tasks` for the definition and `task-files` for the file, and
mention the new task's id under Follow-ups. Without that permission, list
the work and tell your manager instead.

## Finishing

Run the project's checks (its `CLAUDE.md` or `AGENTS.md` names them), then
set `status: finished` and the final `summary`, and finish the report.

## Committing and pushing

Commit your task file together with the work it describes, following the
project's commit rules. The dashboard reads files from disk, so report
updates show up live before you commit; commits are what keep the history
and pass the task on to the next agent in the relay.

**On your task branch (`tasks/<task id>`), push every time you edit the
task file.** Each edit (taking the task, a report update, a question, a
status change, the PR number, finishing) is committed and pushed right
away, to the same name on the remote:

```bash
git push -u origin tasks/<task id>
```

A pushed task file is how a teammate, on another machine, sees where the
task stands: the dashboard also reads the task files on the remote's
branches (after its next fetch of `origin`) and shows each task's newest
copy. Work commits you've already made go along with
that push, which is fine: the branch is yours. Between task file edits
you don't have to push.

**On any other branch, never push on your own**: not the main branch, and
not a branch that isn't `tasks/<task id>`. Push there only when the user
or your orchestrator tells you to.

Whatever the branch: never push to the main branch, never merge, and
never touch branches that aren't yours, unless your manager tells you to.
