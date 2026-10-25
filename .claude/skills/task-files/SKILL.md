---
name: task-files
description: How to create, read and edit gittasker task files in tasks/. Use whenever you work on a task, report progress on it, or create a new task.
---

# Task files

Every unit of work is one task file in `<worktree>/tasks/`. Git is the source
of truth, and the gittasker dashboard watches these files to show progress
live. Follow these rules exactly so every agent's tasks look the same.

## Never rename a task file

**Once a task file is created, it is never renamed or moved.** Its filename is the task's id, and the id is permanent: other
tasks, branches and git history refer to it. Ids are never reused either. If
an id looks wrong, tell your manager; don't fix it yourself.

## Ids and filenames

A task lives at `tasks/<id>.md`, and its id is the filename without `.md`.
Ids are nanoids: 21 characters from `A-Za-z0-9` only, generated on the spot.
Random ids mean agents in different worktrees never collide and need no shared
counter. Generate one with:

```bash
python3 -c "import secrets,string; a=string.ascii_letters+string.digits; print(''.join(secrets.choice(a) for _ in range(21)))"
```

Never make up an id by hand or derive it from the title.

## File format

A task file is Markdown with YAML frontmatter. The current format version is
**3**; always write it for new tasks.

```markdown
---
title: Short imperative summary of the task
version: 3
status: to_do
updatedAt: 2026-10-25T10:42:07.123Z
---

The task definition: what to do, relevant context, and when it is done.

## Report

…filled in by the agent working on the task…
```

- `title`: one line, imperative ("Parse task files in filesystem").
- `version`: the task file format version, not a revision counter. Don't bump
  it when you edit the task (the one exception: v2 → v3, below).
- `status`: where the task stands. Required since version 2; it must be one of:
  - `backlog`: not planned yet.
  - `to_do`: ready to be picked up.
  - `in_progress`: an agent is working on it.
  - `finished`: done.
  - `cancelled`: won't be done (replaced by another task, rejected, or no
    longer needed).

  **A worker never cancels its own task.** If you think your task should be
  cancelled, say so under Open questions and ask your manager. Whoever
  cancels a task (the user, or the orchestrator on the user's say-so) sets
  `status: cancelled` and adds a short `## Report` saying why and, if it was
  replaced, which task replaces it.
- `updatedAt`: when the file was last edited. Required in version 3. **Set
  it to the current time on every edit** of the file (creation, status,
  definition or report), whoever makes the edit. Get the value with:

  ```bash
  node -e "console.log(new Date().toISOString())"
  ```

  Write it exactly as printed (UTC, milliseconds, `Z`), unquoted. Any other
  form makes the file unreadable on the dashboard, and an unreadable copy
  wins over every other copy of the task. Otherwise the dashboard uses
  `updatedAt` to pick the newest copy of a task across worktrees, so a stale
  `updatedAt` can make an old copy win.

**Upgrade a version 2 task to version 3 when you edit it** (the user's
decision). In the same edit, change `version: 2` to `version: 3` and add
`updatedAt` with the current time. This is the only upgrade allowed:
otherwise **never upgrade an existing task file's version**. A version 1
task (no `status`) stays version 1 and has no status or `updatedAt` to
update; the dashboard shows it as `finished`. Any later version change needs
the user.

**Never add a new format version on your own.** A new version is needed only
when a feature has to store something task files don't hold yet, and that is a
big decision that only the user makes. Never add one, or change the format,
without the user's explicit permission. If you think your work needs one, say
so under Open questions and ask your manager. Once the user has approved it,
the steps are in the comment on `Versions` in
`packages/filesystem/src/content.ts`.
- The body has two parts:
  1. **Definition**, on top: written by whoever creates the task. It states
     the goal, the context needed, and when the task is done.
  2. **Report**, below a `## Report` heading: written by the agent working on
     the task, like a PR description. Everything after `## Report` belongs to
     the report, so don't use that heading in the definition.

## Working on your task

You own exactly one task: the one your manager (the user or the orchestrator
agent that started you) gave you.

- **Edit only your own task file.** Never touch other task files, even to fix
  a typo; other agents own them, and editing them causes conflicts between
  worktrees.
- **Don't rewrite the definition.** If it's wrong or unclear, note it under
  Open questions and tell your manager.
- **Keep the status current**, like the report: set `status: in_progress`
  when you start and `status: finished` when the work is done. If your task
  is version 2, upgrade it to version 3 in that first edit (above). A
  version 1 task has no status; leave its frontmatter alone.
- **Set `updatedAt` on every edit** of a version 3 task file, report updates
  included, with the command above.
- **Keep the report current while you work**, not only at the end. Update it
  after each meaningful step (a finding, a decision, a finished piece of
  work), so the dashboard shows real progress and the next agent can pick up
  if you stop.
- **Continuing a relay:** if you took over from a previous agent, the report
  already has content. Build on it: add what you did and update what changed.
  Don't erase earlier findings; mark them outdated if they no longer hold.

Report template (drop sections that would be empty):

```markdown
## Report

### Summary

Two or three sentences: where the task stands and what changed.

### What was done

- Concrete changes, with file paths.

### Key findings

- Things you learned that aren't obvious from the code or the diff.

### Decisions

- Choices you made and why, including options you rejected.

### Open questions

- Things you need your manager to decide.

### Follow-ups

- Work you found that is out of scope for this task.
```

Write for the next agent and for the user reading the dashboard: be specific,
name files and commands, and don't pad.

## Creating new tasks

Create a task file only when your manager has allowed you to in your
instructions. Without that permission, list the work under Follow-ups in your
report and tell your manager instead.

When you are allowed:

1. Generate a fresh id with the command above.
2. Write `tasks/<id>.md` with the version 3 frontmatter (`updatedAt` set to
   the current time) and a definition
   clear enough for an agent with no context. Set `status` to `backlog` or
   `to_do`, as your manager told you. Leave out `## Report`; the agent who takes
   the task writes it.
3. Mention the new task's id under Follow-ups in your own report.

After you create a task file, it's owned by whoever takes the task; don't edit
it again unless your manager tells you to.

## Committing

Commit your task file together with the work it describes, following the
repository's commit rules. The dashboard reads files from disk, so report
updates show up live before you commit; commits are what keep the history and
pass the task on to the next agent in the relay.
