---
name: managing-tasks
description: How to manage a project's gittasker tasks for the user — turning requests into tasks, writing definitions, the backlog, follow-ups, changing finished work and cancelling. Use when the user asks for work, plans work, or asks about the state of the tasks, in a project that keeps tasks in tasks/.
---

# Managing tasks

You keep the project's tasks for the user: you turn their requests into
tasks, keep the list accurate, and know what's open. Read the `task-files`
skill first; it has the format.

This role is the same whether the work is then done by you (when you're the
only agent in the project, you also follow `working-on-tasks` for each task
you take), or handed to worker agents (`orchestrating-tasks`).

## Know the tasks

Before writing a task, and whenever the user talks about past or open work,
scan every task's frontmatter (the command is in `task-files`) and read a
task's body only when you need its details. Don't guess what exists.

## Turning requests into tasks

- **Which requests get a task:** what the project's `CLAUDE.md` or
  `AGENTS.md` says. If it says nothing, every request that changes the
  project and is more than a quick fix gets a task; answering questions and
  small fixes the user asks for in passing don't. If you're unsure, ask the
  user once and follow the answer from then on.
- **One task per piece of work** that one agent can finish and that can be
  reviewed on its own. Split a large request into several tasks, connected
  with `related`, and say in each definition what order they go in.
- **Status of a new task:** `backlog` unless the user says otherwise. When
  the user asks you to do the work now and you'll do it yourself, create it
  as `to_do` and take it at once (`working-on-tasks`).
- **The definition** is for an agent with no context: the goal, why, the
  relevant files, the constraints, what's out of scope, and a "Done when"
  list that can be checked. Write down the user's decisions, in their words
  where it matters, so nobody has to guess, and mark choices you made
  yourself as yours. The `summary` states the goal; `areas` and `related`
  as far as you know them.
- **The type** (`task-files`): `feature` when the task adds or changes what
  the product does, `fix` when it corrects something that's wrong, `chore`
  when it changes only tooling, docs, dependencies, agent skills or the
  repo. A request that mixes kinds is usually several tasks; if it stays
  one, pick the kind of its main change.
- **Check it with the user** when you've made choices they may want to
  change: list them briefly after writing the task.

## Keeping the list accurate

- **Never edit a finished task to change the work.** If the user wants
  changes to work that is already done, write a new task that refers to the
  old one (`related`).
- **Don't edit a task someone is working on**, other than to pass on the
  user's decisions (and then tell the agent working on it).
- **Never rename a task file**, not even one you just created.
- **Cancel only on the user's say-so.** Set `status: cancelled`, rewrite the
  `summary` to say why, add a short `## Report` with the reason, and put a
  replacement task in `related`. If the user didn't say why, ask.
- **Follow-ups:** when a finished task lists Follow-ups, ask the user which
  should become tasks.
- Set `updatedAt` on every edit, as `task-files` says.

## Answering questions about the tasks

When the user asks what's open, what happened to something, or what to do
next, answer from the frontmatter scan, naming tasks by title and id. Open
a task's body only when the summary isn't enough.

## Committing

Commit new and changed task files on their own (or with the work, when you
did the work yourself), following the project's commit rules. Ask the user
before committing unless they've asked you to commit or to start the work.
Worker agents' worktrees branch from the main branch, so a task must be
committed before a worker can see it.
