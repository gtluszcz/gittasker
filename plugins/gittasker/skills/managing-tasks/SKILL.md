---
name: managing-tasks
description: How to manage a project's gittasker tasks for the user — turning requests into tasks, writing definitions, choosing tags, the backlog, follow-ups, changing finished work and cancelling. Use when the user asks for work, plans work, or asks about the state of the tasks, in a project that keeps tasks in tasks/.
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
  reviewed on its own. Split a large request into several tasks.
- **Tasks that must go in order are chained with `blockedBy`**
  (`task-files`), not only described in prose: each task lists the ones
  that must be finished before working on it makes sense, so an
  orchestrator can read the order from the frontmatter. A chain is each
  task blocked by the one before. List only existing ids (create the
  blockers first) and never make a cycle. Tasks that are only loosely
  coupled, worth reading while working on the other but not waiting for
  it, go in `related` instead; a blocker doesn't need to be in `related`
  too. The definition can still say why the order matters.
- **Status of a new task:** `backlog` unless the user says otherwise. When
  the user asks you to do the work now and you'll do it yourself, create it
  as `to_do` and take it at once (`working-on-tasks`).
- **The definition** is for an agent with no context. Write every new
  task's definition with the template below. The `summary` states the
  goal; `blockedBy` with the tasks it waits for (`[]` for none), and
  `areas` and `related` as far as you know them.
- **The type** (`task-files`): `feature` when the task adds or changes what
  the product does, `fix` when it corrects something that's wrong, `chore`
  when it changes only tooling, docs, dependencies, agent skills or the
  repo. A request that mixes kinds is usually several tasks; if it stays
  one, pick the kind of its main change. A `fix` task's title starts with
  "Fix" (`task-files`).
- **The tags:** those in use that fit the task, and new ones only with
  the user's approval (below, "Choosing tags").
- **Check it with the user** when you've made choices they may want to
  change: list them briefly after writing the task.

## Choosing tags

A tag (`task-files`) names a recurring theme among the tasks, as the user
sees it: a product area or a feature domain (`statistics`, `filters`,
`card-subtitle`) that several tasks share or will share. It's not the
kind of work (that's `type`), nor where the code is (`areas`), nor one
feature, one piece of work or a one-off topic: a tag never ends, so work
on the same theme months later gets the same tag, and the board can show
all of it together.

**Add tags with caution.** Tags are only useful while there are few of
them and each one gathers a real group of tasks. Tag a task only when it
clearly belongs to such a theme; **when in doubt, no tag**. Many tasks
have none.

**The tags in use are the vocabulary.** There's no other list of tags to
keep in sync. Before choosing tags, print every tag in use, with how many
tasks have it, from the frontmatter only (bodies can quote a `tags` line):

```bash
fm() { awk 'NR==1{next} /^---/{exit} {print}' "$1"; }
for f in tasks/*.md; do fm "$f" | sed -n 's/^tags: *\[\(.*\)\] *$/\1/p' | tr ',' '\n'; done | tr -d ' ' | grep . | sort | uniq -c
```

It prints one line per tag, alphabetically, e.g. `   3 statistics`; no
output means no task has tags yet. The tasks with one tag are a query in
`task-files` ("Example queries").

- **Give a task the tags in use that clearly fit it**, rarely more than
  one or two. No tag is the answer when none clearly fits.
- **A new tag is the exception, and needs the user's approval.** Propose
  one only for a theme that clearly recurs: several tasks already share
  it, or more work on it is plainly coming. Never for a topic only this
  task has. Tell the user its name, which tasks it would gather and why
  the tags in use don't fit; use it only once they approve it, and until
  then leave it out. Prefer a tag in use over a near-duplicate (`stats`
  when `statistics` exists), and name a new one after the theme, in the
  form `task-files` gives (lowercase, words joined by hyphens).
- **Only tasks you create or edit anyway get tags** (`task-files`, "Older
  versions"). Don't edit task files just to tag them unless the user asks.

## The definition

**A definition says how the product should behave after the change, not
how to build it.** A task can wait in the backlog for weeks while other
work changes the code. Implementation steps written today (which files to
edit, which functions to add, how to structure them) are often wrong by
the time an agent picks the task up, and they steer it away from reading
the code as it is then. The agent working on the task reads the current
code and decides the implementation.

- Write requirements someone could check by using the product: what the
  user sees and can do, what happens in edge cases and on errors, what
  must keep working as before.
- Context describes how the product behaves today, from the outside, and
  what the code can't tell: why the change is wanted, constraints,
  earlier tasks.
- Implementation goes in a definition only when it's a requirement in its
  own right: the user decided it (a library, a data format, an API
  contract), or the project's rules require it. Write it under User's
  decisions, as the outcome required, not as steps.
- For a `chore`, the behaviour is that of the tooling, docs or repo: what
  a command does, what the docs cover, what a contributor can do
  afterwards.
- No pointers to files in the repo: `task-files` ("Pointing to code and
  files") has what you may link to.

Definition template (leave out sections that would be empty, except Goal
and Done when):

```markdown
## Definition

### Goal

What the task achieves and why, in a few sentences.

### Context

- What an agent with no context needs to know: how the product behaves
  today, why the change is wanted, earlier tasks (by id), constraints.

### User's decisions

- What the user decided, in their words where it matters, so nobody has
  to guess.

### Behaviour

- How the product behaves after the change: what users see and can do,
  edge cases and errors, what must not change. Mark choices you made
  yourself as yours ("my default"), so the user can change them.

### Out of scope

- What not to do, and follow-ups this task leaves for later.

### Docs

- Which docs must cover the new behaviour.

### Done when

- Conditions that can be checked, stated as behaviour, plus the project's
  checks.
```

Done when is a plain list, not checkboxes: nobody ticks them, since the
definition isn't edited once work starts. Sections are `###` headings
under `## Definition`; never use `## Report` in the definition, since
everything after it belongs to the report.

The template is a convention of these skills, not part of the file format:
gittasker's parser reads the body as free text and doesn't check its
headings, so older tasks with definitions laid out differently stay valid
and are left as they are.

## Keeping the list accurate

- **Never edit a finished task to change the work.** If the user wants
  changes to work that is already done, write a new task that refers to the
  old one (`related`). Fixing a task's own work (review feedback, a failing
  check, a mistake in it) stays on that task, and the task goes back to
  `in_progress` while it's fixed (`working-on-tasks`).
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
