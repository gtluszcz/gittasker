---
name: task-files
description: What gittasker task files are and how to read, write and edit them in tasks/ — the format, ids, the frontmatter fields and the frontmatter-first scan. Use whenever you read, create or edit a task file, or need an overview of a project's tasks.
---

# Task files

A project that uses gittasker tracks every unit of work as one task file in
`<worktree>/tasks/`. Git is the source of truth, and the gittasker dashboard
watches these files to show progress live. This skill is the format and how
to read and edit it. Who does what with tasks is in the other gittasker
skills: `working-on-tasks` (the agent that owns a task), `managing-tasks`
(creating and organizing tasks) and `orchestrating-tasks` (handing tasks to
worker agents).

The skills name each other by these bare names. Your tool may list them
with a prefix, as Claude Code does for skills from a plugin
(`gittasker:working-on-tasks`); load the one your skill list shows.

Follow these rules exactly, so every agent's tasks look the same and the
dashboard can read them.

## Never rename a task file

**Once a task file is created, it is never renamed or moved.** Its filename
is the task's id, and the id is permanent: other tasks, branches and git
history refer to it. Ids are never reused either. If an id looks wrong, tell
the user; don't fix it yourself.

## Scanning tasks: frontmatter first

The frontmatter is written so that an agent can work from it alone: it says
what each task is, what kind of work it is, where it stands, when it was
created and last edited, what came out of it, which areas it touched,
which parts of the product it's about (its tags), which tasks it's
connected to, which tasks must be finished before it can start and its
PR. **When you need an overview of the tasks** (what
exists, what's open, what touched an area, what a task led to), print
every task's frontmatter and work from that:

```bash
for f in tasks/*.md; do echo "# ${f#tasks/}"; awk 'NR==1{next} /^---/{exit} {print}' "$f"; done
```

Read a task's body (its definition and report) only when you need its
details: you're working on it, writing a task that builds on it, or the
summary doesn't answer the question. That's why the summary and the other
fields must stay accurate.

### Example queries

To answer a narrower question, filter on the frontmatter. **Never `grep`
whole task files** for a field: bodies quote frontmatter (in reports,
examples, definitions), so `grep '^status:' tasks/*.md` counts lines that
aren't any task's status. Each query below defines `fm`, which prints one
file's frontmatter; a shell function doesn't outlive its command, so keep
the definition in the same command.

Tasks matching some conditions, as id and title (here: chores in the
backlog):

```bash
fm() { awk 'NR==1{next} /^---/{exit} {print}' "$1"; }
for f in tasks/*.md; do has() { fm "$f" | grep -Eq "$1"; }
  has '^type: chore$' && has '^status: backlog$' && echo "${f#tasks/} $(fm "$f" | sed -n 's/^title: //p')"
done
```

`has PATTERN` is true when a line of the task's frontmatter matches the
pattern. Combine conditions with `&&`, `||` and `!`, one field per `has`:
the fields are on separate lines, so one pattern can't match two of them.
Replace `echo …` with `{ echo "# ${f#tasks/}"; fm "$f"; }` to print the
tasks' whole frontmatter. Patterns:

- open tasks: `^status: (backlog|to_do|in_progress)$`
- one status: `^status: to_do$`
- one type: `^type: fix$`; files from before version 5 have no `type`
  and are features, so for features use
  `{ has '^type: feature$' || ! has '^type:'; }`
- tasks that changed an area: `^areas: \[(.*, )?web(,|\])`
- tasks with a tag: `^tags: \[(.*, )?statistics(,|\])`; every tag in use,
  with how many tasks have it, is a command in `managing-tasks`
  ("Choosing tags")
- tasks that list a task in `related`: `^related: .*<id>` (that task's
  own `related` has the other direction)
- the tasks a task blocks (those waiting for it): `^blockedBy: .*<id>`
- the task of a PR: `^pr: 16$`
- a word anywhere in the frontmatter, such as the title or summary,
  ignoring case: `fm "$f" | grep -qi 'websocket'` in place of a `has`

A task's blockers, each with its status and title (the task's own
`blockedBy` lists them; an id with no file is printed as missing):

```bash
fm() { awk 'NR==1{next} /^---/{exit} {print}' "$1"; }
for id in $(fm tasks/<id>.md | sed -n 's/^blockedBy: *\[\(.*\)\] *$/\1/p' | tr ',' ' '); do
  f="tasks/$id.md"; if [ -f "$f" ]; then echo "$id $(fm "$f" | sed -n 's/^status: //p') $(fm "$f" | sed -n 's/^title: //p')"; else echo "$id missing"; fi
done
```

The task can start when every line says `finished`.

How many tasks have each status:

```bash
fm() { awk 'NR==1{next} /^---/{exit} {print}' "$1"; }
for f in tasks/*.md; do fm "$f" | grep '^status:'; done | sort | uniq -c
```

The most recently edited tasks, newest first:

```bash
fm() { awk 'NR==1{next} /^---/{exit} {print}' "$1"; }
for f in tasks/*.md; do echo "$(fm "$f" | sed -n 's/^updatedAt: //p') ${f#tasks/} $(fm "$f" | sed -n 's/^title: //p')"; done | sort -r | head -10
```

## Ids and filenames

A task lives at `tasks/<id>.md`, and its id is the filename without `.md`.
Ids are nanoids: 21 characters from `A-Za-z0-9` only, generated on the spot.
Random ids mean agents in different worktrees never collide and need no
shared counter. Generate one with:

```bash
python3 -c "import secrets,string; a=string.ascii_letters+string.digits; print(''.join(secrets.choice(a) for _ in range(21)))"
```

Never make up an id by hand or derive it from the title.

## File format

A task file is Markdown with YAML frontmatter. The current format version is
**8**; always write it for new tasks.

```markdown
---
title: Short imperative summary of the task
version: 8
type: feature
status: to_do
updatedAt: 2026-10-25T10:42:07.123Z
createdAt: 2026-10-24T16:03:51.408Z
summary: >-
  One or two sentences: what the task is for while it's open, what came out
  of it once it's finished.
areas: [web, server]
tags: [statistics]
related: [jBf6xnMJ9tkm9W09dcyTI]
blockedBy: [Hc9dWe4FgJ6kL0mN3pQrS]
pr: 16
---

## Definition

### Goal

What the task achieves and why.

…the other sections of the definition template (`managing-tasks`)…

### Done when

- Conditions that can be checked.

## Report

…filled in by the agent working on the task…
```

- `title`: one line, imperative ("Parse task files in filesystem"). A
  `fix` task's title starts with "Fix" ("Fix displaying past card
  attempts"), so fixes stand out in a list of titles.
- `version`: the task file format version, not a revision counter. Don't
  bump it when you edit the task (the one exception: upgrading v2 to v7
  files to v8, below).
- `type`: what kind of work the task is. Required since version 5; it must
  be one of:
  - `feature`: adds or changes what the product does.
  - `fix`: corrects something that's wrong (a bug, a broken behaviour, a
    mistake in earlier work).
  - `chore`: work that doesn't change what the product does: tooling,
    docs, dependencies, agent skills, the repo.

  Tasks from older versions are read as `feature`.
- `status`: where the task stands. Required since version 2; it must be one
  of:
  - `backlog`: not planned yet.
  - `to_do`: ready to be picked up.
  - `in_progress`: an agent is working on it.
  - `finished`: done.
  - `cancelled`: won't be done (replaced by another task, rejected, or no
    longer needed). A cancelled task has a short `## Report` saying why;
    its `summary` says why too, and a replacement task goes in `related`.
    Only the user decides to cancel a task (`managing-tasks`).
- `updatedAt`: when the file was last edited. Required since version 3.
  **Set it to the current time on every edit** of the file (creation,
  status, definition or report), whoever makes the edit. Get the value with
  either of:

  ```bash
  node -e "console.log(new Date().toISOString())"
  python3 -c "from datetime import datetime,timezone; print(datetime.now(timezone.utc).isoformat(timespec='milliseconds').replace('+00:00','Z'))"
  ```

  Write it exactly as printed (UTC, milliseconds, `Z`), unquoted. Any other
  form makes the file unreadable on the dashboard, and an unreadable copy
  in a worktree wins over every other copy of the task. Otherwise the
  dashboard uses `updatedAt` to pick the newest copy of a task across the
  worktrees and the branches of the `origin` remote, so a stale
  `updatedAt` can make an old copy win.
- `createdAt`: when the task file was created. Required since version 6.
  **Set it once, when you create the file**, to the same value as that
  first `updatedAt`, and never change it afterwards. Same form as
  `updatedAt` (UTC, milliseconds, `Z`, unquoted, from the commands above);
  any other form makes the file unreadable on the dashboard. Tasks from
  older versions are read with `createdAt` `2025-11-20T09:19:47.000Z` (the
  time of gittasker's first commit), the value they get when upgraded
  (below).
- `summary`: required since version 4. One or two sentences for an agent
  scanning the tasks (above), specific enough to act on: name the
  behaviour, commands and decisions, not "improved the UI", and no paths
  to files in the repo (see "Pointing to code and files"). While the
  task is open it states the goal; once it's `finished` it states what
  came out of it, and once it's `cancelled`, why. Always write it as a
  folded block (`summary: >-`, then the text on the next lines, indented
  two spaces), so colons, quotes and backticks in it can't break the YAML.
- `areas`: optional (version 4); the parts of the project the task changes,
  as a list. The project's `CLAUDE.md` or `AGENTS.md` names its areas
  (usually its packages or top-level folders); if it names none, use the
  packages or top-level folders the task changes. `repo` is for work outside
  them (agent skills, root config, CI, GitHub); keeping the docs up to date
  alone doesn't count as `repo`.
- `tags`: optional (version 7); recurring themes the task belongs to (a
  product area, a feature domain), as a list, e.g.
  `tags: [statistics, card-subtitle]`. Each tag is lowercase letters and
  digits, words joined by single hyphens; any other tag (capitals,
  spaces, underscores, a number on its own) makes the file unreadable on
  the dashboard. A tag is listed once. Unlike `areas` (where the code is)
  and `type` (what kind of work), a tag says what the task is about for
  the user, and it never ends: later work on the same theme gets the same
  tag. Tags are used sparingly: only for themes several tasks share, never
  for a one-off topic, and many tasks have none. Which tags to give a
  task, and how new tags come about, is in `managing-tasks` ("Choosing
  tags"). Tasks from older versions have none.
- `related`: optional (version 4); ids of loosely coupled tasks, as a
  list: tasks worth reading while working on this one, such as the task
  it follows up on, replaces or is replaced by. The summary or the
  definition says how they're connected. List only existing ids. A task
  that must be finished first goes in `blockedBy` instead; it doesn't
  have to be in `related` too (listing it in both is allowed).
- `blockedBy`: required since version 8; ids of the tasks that must be
  `finished` before this one can be worked on, because working on it
  before then is pointless or impossible, as a list, e.g.
  `blockedBy: [Hc9dWe4FgJ6kL0mN3pQrS]`. Write `blockedBy: []` for a task
  with no blockers: a version 8 file without `blockedBy` is unreadable on
  the dashboard, and so is an entry that isn't a task id (letters,
  digits, `_` and `-` only: no `.md`, path or title). An id is listed
  once. A chain of tasks that must go in order is each task blocked by
  the one before. List only existing ids, and never make a cycle (a task
  blocked, directly or not, by itself): the parser can't check either,
  since one file can't see the others. It's not `related`: a task in
  `blockedBy` doesn't have to be in `related` too, though it may be.
  Tasks from older versions have none.
- `pr`: optional (version 4); the number of the task's GitHub pull request,
  e.g. `pr: 16`. Leave it out until a PR exists.

Write `areas`, `tags`, `related` and `blockedBy` on one line in brackets,
as above (not as a YAML block list): the queries in this skill and in the
other skills rely on it.

The body has two parts:

1. **Definition**, on top, under a `## Definition` heading: written by
   whoever creates the task, with `###` sections from the definition
   template in `managing-tasks` (Goal, Context, Behaviour, Done when and
   others). The template is a convention, not part of the format: the
   parser reads the body as free text, so definitions written before it,
   or laid out differently, are still valid.
2. **Report**, below a `## Report` heading: written by the agent working on
   the task, like a PR description. Everything after `## Report` belongs to
   the report, so don't use that heading in the definition. The template is
   in `working-on-tasks`.

## Pointing to code and files

Task files are read long after they're written, while the code keeps
moving: files are renamed, split and deleted, and line numbers shift with
every edit. A pointer into the repo that was right when written is often
wrong, or misleading, by the time someone reads it. So, anywhere in a task
file (summary, definition and report):

- **Don't point to files in the repo:** no repo paths (`src/app.ts`), no
  `file:line` references, no relative links to them. Say what you mean in
  terms that last: the behaviour, the feature, the command.
- **What you may link to:**
  - other tasks, by id (ids are permanent);
  - web pages (`https://…`);
  - GitHub permanent links to a file or lines at a fixed commit:
    `https://github.com/<owner>/<repo>/blob/<full commit sha>/<path>#L10-L20`.
    Use the full SHA of a commit that's already pushed (`git rev-parse
    HEAD` after the push; the owner and repo are in `git remote get-url
    origin`), never a branch name: `/blob/main/…` drifts like a path
    does. Link code this way only when the exact code matters, e.g. to
    show what a finding was about.
- The diff of a task's work is its PR (`pr`); don't list changed files.

## Older versions

**Upgrade a version 2, 3, 4, 5, 6 or 7 task to version 8 when you edit
it.** In the same edit, set `version: 8` and add `blockedBy` with the
task's blockers, or `blockedBy: []` if it has none. A file older than
version 7 also gets everything the later versions added:

- a v2 to v6 file gets `tags` if any clearly fit (`managing-tasks`,
  "Choosing tags"; leave `tags` out if none do);

- a v2 to v5 file gets `createdAt` with exactly
  `2025-11-20T09:19:47.000Z`, the value the dashboard already shows for
  older tasks (never the current time, nor a date guessed from git
  history);
- a v2, v3 or v4 file also gets `type`, chosen from the task's definition
  (above);
- a v2 or v3 file also gets `updatedAt` with the current time (a v2 file
  has none) and `summary`, `areas`, `related` and `pr` from the task's
  definition and report.

This is the only upgrade allowed: otherwise **never upgrade an existing
task file's version**. A version 1 task (no `status`) stays version 1 and
has no status or `updatedAt` to update; the dashboard shows it as
`finished`. Only the task files you edit anyway are upgraded and get tags
or blockers: never edit other files just to upgrade, tag them or record
their blockers.

**Never change the format.** The format is defined by gittasker's parser
(the version schemas in `packages/filesystem/src/taskFile/` in the
gittasker repo), and only the user decides to change it, with a new
version. Don't add fields or values the format doesn't have; the dashboard
can't read them, or ignores them. If a task needs something the format
can't hold, put it in the body and tell the user.

## Creating a task file

How to decide which tasks to create, and what goes in a definition, is in
`managing-tasks`. The file itself:

1. Generate a fresh id with the command above.
2. Write `tasks/<id>.md` with the version 8 frontmatter: `type` for the
   kind of work, `updatedAt` and `createdAt` both set to the current time
   (one value), `summary` stating the goal, `status` as decided, `tags`
   that fit (`managing-tasks`, "Choosing tags"), `blockedBy` with the
   tasks that must be finished first (`[]` for none), and `areas` and
   `related` as far as you know them.
3. Write the definition below it, with the definition template in
   `managing-tasks`. Leave out `## Report`; the agent who takes the task
   writes it.
