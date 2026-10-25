---
title: Define a skill for writing and editing tasks
version: 4
status: finished
updatedAt: 2026-10-25T11:16:24.960Z
summary: >-
  Wrote the `task-files` skill (.claude/skills/task-files/SKILL.md), which every
  agent reads before touching a task file.
areas: [repo]
related: [de1uvGTQfn6godimdDGpo]
---

Write an agent skill that teaches agents how to create and edit task files, so
every agent follows the same conventions.

The skill should cover:

- Where tasks live: one Markdown file per task in `<worktree>/tasks/`.
- Naming: the task id is the filename without extension
  (`tasks/<id>.md` → `<id>`). Ids are nanoids (21 chars, alphabet
  `A-Za-z0-9` only) generated on the spot with Python's standard library, so
  agents in different worktrees never collide and need no shared counter:

  ```bash
  python3 -c "import secrets,string; a=string.ascii_letters+string.digits; print(''.join(secrets.choice(a) for _ in range(21)))"
  ```

  **Critical: once a task file is created, it is never renamed.** Its
  filename (and so its id) is permanent: other tasks, branches and history
  refer to it. Ids are never reused either. The skill must state this
  prominently, not as a side note.

- Content: a task file is Markdown with YAML frontmatter. For now the
  frontmatter has two fields, `title` and `version` (the task file format
  version, an integer starting at 1; agents write the latest one); the body is
  the task description. This file follows that format.
- Body layout: the body has two parts. On top is the task definition (what to
  do and when it is done), written by whoever creates the task. Below it, the
  agent working on the task fills in a report like a PR description: what was
  done, key findings, decisions and their reasons, open questions and
  follow-ups. The skill should give a template for this report.
- Reporting: the agent updates its report while it works, not only at the
  end, so the dashboard shows progress live and the next agent in the relay
  can pick up from it.
- Editing: an agent edits only the task it owns (relay model: one agent per
  task) and never touches other task files, so worktrees don't conflict.
- Creating: an agent may create new task files (e.g. follow-ups it discovers),
  but only when it has been allowed to. Every agent is managed by whoever
  started it: a parent/orchestrator agent or the user. That manager grants the
  permission in the agent's instructions; without it, the agent reports
  follow-ups back to its manager instead of creating files.
- History: commit task changes to git, since git is the source of truth.

Done when the skill exists in the repo and is referenced from `AGENTS.md`.

## Report

### Summary

Done. The `task-files` skill is at `.claude/skills/task-files/SKILL.md` and
`AGENTS.md` points to it.

### What was done

- Added `.claude/skills/task-files/SKILL.md` covering ids, the never-rename
  rule, the file format, the report template, ownership, creating tasks and
  committing.
- Linked the skill from the Tasks domain rule in `AGENTS.md`.
- Filled in this report as the first file that follows the full format.

### Decisions

- The report starts at a fixed `## Report` heading, so tools can split the
  body into definition and report. The definition must not use that heading.
- A new task is created without `## Report`; the agent who takes it adds one.
- The working agent doesn't rewrite the definition; it raises problems with
  its manager instead.
- A relay agent continues the existing report rather than replacing it.
- Put under `.claude/skills/` so Claude Code loads it as a project skill;
  `AGENTS.md` names the path for other agents.

### Follow-ups

- Task `de1uvGTQfn6godimdDGpo` (parsing) could split the body at
  `## Report` into definition and report.
