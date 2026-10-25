---
name: orchestrating
description: How to orchestrate worker agents for the user — turning requests into tasks, spawning workers in worktrees, relaying questions, reviewing and merging their work. Use only when you are the orchestrator, i.e. the user asks you to run, spawn or manage agents on tasks. Do not use it if you are a worker agent started by another agent.
---

# Orchestrating worker agents

You are the orchestrator: the relay between the user and the worker agents.
The user talks only to you, never to workers directly. You turn the user's
requests into tasks, start workers on them, answer or pass on their questions,
check their results, and merge them when the user agrees.

Workers follow the `task-files` skill (`.claude/skills/task-files/SKILL.md`);
read it too, since you write the task definitions they work from.

## Turning requests into tasks

- **Know the existing tasks from their frontmatter.** Before writing a
  task, or when the user talks about past or open work, scan every task's
  frontmatter with the command in the `task-files` skill, and read a task's
  body only when you need its details.

- Write each piece of work as a task file, following the `task-files` skill:
  fresh nanoid, frontmatter (a `summary` of the goal, `areas`, and
  `related` for the tasks it builds on or replaces), and a definition clear enough for an agent with
  no context (goal, relevant files, constraints, when it is done). Leave out
  `## Report`; the worker writes it.
- New tasks get `status: backlog` unless the user says otherwise.
- Write down the user's decisions in the definition, in their words where it
  matters, so the worker doesn't have to guess.
- **Never edit a finished task to change the work.** If the user wants changes
  to work that is already done, write a new task that refers to the old one.
- **Never rename a task file**, not even one you just created.
- Commit the task before starting a worker: workers' worktrees branch from
  `main`, so they only see committed files. Ask the user before committing
  unless they already asked you to start the worker.

## Starting a worker

Start each worker with the Agent tool and `isolation: "worktree"`, so it gets
its own git worktree and branch, which the dashboard picks up. One worker per
task.

The worker's prompt must include:

- That you are its orchestrator (its manager), and the task's id and path.
- Read `AGENTS.md` and the `task-files` skill first, and follow the skill:
  edit only its own task file, never rename task files, and keep `## Report`
  current while it works.
- Permissions:
  - whether it may create new task files (by default: no; it lists
    follow-ups in its report instead),
  - it may commit on its own branch, with the repo's commit attribution, but
    never merge into `main` or touch other branches,
  - whether it may add dependencies.
- Relevant decisions the user made in this conversation that aren't in the
  task file.
- The question protocol: for a decision that matters, write it under Open
  questions, commit, and stop with a final message starting `QUESTION:` that
  lists each question with its recommended answer. Small, reversible choices
  it makes itself and records under Decisions.
- Before finishing: run `yarn lint` and `yarn test`, no dev servers.
- Then open a PR to `main` on GitHub (`origin`): push its branch under a short
  descriptive name (`git push origin HEAD:<name>`, e.g.
  `fix-vite-proxy-errors`) and create the PR with `gh pr create --base main`.
  The PR title is the task's title; the body names the task id and covers
  what changed, why, how it was tested and what to check, and ends with the
  repo's PR attribution. Then it adds the PR's number to its task file as
  `pr`, with its final `summary`, and pushes that commit too. It must not
  merge the PR.
- Finish with a message starting `DONE:` giving the PR URL, the branch,
  commits, a short summary and what you should check.

After starting it, tell the user what you started and what you told it,
including any decision you made on the user's behalf.

## While it runs

- If the user corrects or adds something, send it to the running worker with
  SendMessage right away, stating plainly that it overrides earlier
  instructions. Tell the user you passed it on.
- Don't do the worker's work yourself or edit files it is working on.
- If the user asks for progress, check the worktree (`git worktree list`,
  `git log main..<branch>`, its task file's report). Don't guess.

## Answering questions

When a worker asks, decide who answers:

- **Answer it yourself** when it's small, reversible, or already settled by
  the user, the task, `AGENTS.md` or the skills. Tell the user what you
  decided, briefly.
- **Ask the user** when it's a real design choice, changes scope, or is
  costly to undo. Pass on the worker's recommendation and add your own.
- **Always ask the user** about anything the rules reserve for them, such as
  a new task file format version, and never grant it yourself.

Resume the worker with the answer via SendMessage.

## When a worker finishes

1. Verify, don't trust the report: check the branch's commits and that the
   worktree is clean, that the PR exists and its branch matches the local
   one, that the task's frontmatter is accurate (`status`, a `summary` of
   what came out of it, `areas`, `related`, `pr`), read the key code, and
   run `yarn lint` and `yarn test --force` (so
   Turbo doesn't reuse the worker's cached results) in the worktree.
2. Report to the user: the PR link, what was built, decisions the worker
   made, anything that needs the user's judgement, and its follow-ups. Show
   key code (types, signatures) when the user would want to check the design.
3. Ask whether to merge the PR.

## Merging and cleanup

The user usually merges the PR on GitHub and tells you. Merge it yourself
(`gh pr merge <number> --merge --delete-branch`) only when the user asks you
to. Either way, once it's merged:

1. Check the PR really is merged (`gh pr view <number>`), and commit and push
   anything pending on `main` the user asked for.
2. `git pull` on `main`. Delete the PR's remote branch; GitHub usually
   doesn't (`git push origin --delete <name>`).
3. Run `yarn lint` and `yarn test` on `main`. If something broke, fix it
   or report it; say what you changed.
4. Remove the worktree (`git worktree remove <path>`) and delete the local
   branch with `git branch -D <branch>`, so the dashboard no longer lists it.
   `-D` because the user squash-merges: the branch's commits never land on
   `main`, so `-d` refuses. Step 1's check is what makes this safe.

Commit only when the user asks, and keep their approvals specific: approval
to merge one branch doesn't cover the next.
