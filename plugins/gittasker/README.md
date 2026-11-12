# gittasker skills

Agent skills for keeping a project's tasks as gittasker task files: one
Markdown file per task in `tasks/`, tracked in git, shown live by the
gittasker dashboard. They're plain skill folders (a `SKILL.md` each), so
any agent that reads skills can use them. Two ways to get them are
documented here: as a plugin for Claude Code, and as copies committed in
a project's `.agents/skills`, for opencode and for teams whose members
use different tools.

| Skill | For |
| :- | :- |
| `task-files` | The format: ids, frontmatter fields, reading (frontmatter first) and editing task files |
| `working-on-tasks` | The agent that owns a task: its `tasks/<id>` branch, status, report, frontmatter, questions, committing and pushing |
| `managing-tasks` | Turning the user's requests into tasks, the definition template, the backlog, follow-ups, cancelling |
| `orchestrating-tasks` | Handing tasks to worker agents, each in its own worktree (`.agents/worktrees/<id>`) on its `tasks/<id>` branch, review and merge |

From the Claude Code plugin they load as `gittasker:<skill>`
(`gittasker:task-files`); from a skills folder under their bare names
(`task-files`). The skills name each other by the bare names, which both
understand.

A project where one agent works at a time needs the first three; the agent
manages the tasks and works on them. `orchestrating-tasks` is for running
several worker agents; a project that uses it adds `.agents/worktrees/`
to its `.gitignore`, where the workers' worktrees go.

Which route:

- Everyone on the project uses Claude Code and can read this repo: the
  plugin (next section).
- Someone uses opencode, or can't read this repo: committed copies
  (below). Then the Claude Code users link to the copies and don't use
  the plugin in that project.

## Claude Code: the plugin

The repo is private, so you need read access to `gtluszcz/gittasker` with
your git credentials (e.g. `gh auth login`).

1. Add the marketplace and enable the plugin in the project's checked-in
   `.claude/settings.json`, so everyone working in the project gets it:

   ```json
   {
     "extraKnownMarketplaces": {
       "gittasker": {
         "source": { "source": "github", "repo": "gtluszcz/gittasker" },
         "autoUpdate": true
       }
     },
     "enabledPlugins": {
       "gittasker@gittasker": true
     }
   }
   ```

   Claude Code registers the marketplace once you trust the folder, at the
   next session start. Just for yourself instead, run
   `/plugin marketplace add gtluszcz/gittasker` and then
   `/plugin install gittasker@gittasker` in a session.

2. Tell agents how the project uses tasks, in its `CLAUDE.md` (or
   `AGENTS.md`). For one agent at a time, for example:

   ```markdown
   ## Tasks

   This project tracks work as gittasker task files in `tasks/` (the
   `gittasker` plugin's skills). You are the only agent; the user is your
   manager. Manage the tasks (`managing-tasks`) and work on them
   (`working-on-tasks`):

   - When the user asks for work, create a task for it unless one exists,
     then take it: `in_progress` when you start, `finished` when done.
   - Keep the report and the frontmatter current, and commit the task file
     with the work.
   - When the user asks about tasks, start from the frontmatter scan.
   - Areas: `api`, `ui`, `docs`, and `repo` for everything else.
   - Checks before finishing a task: `npm test`.
   ```

3. To watch the tasks live, add the project's folder on the gittasker
   dashboard's welcome page. While the project is open there, the
   dashboard also runs `git fetch` on its `origin` remote every 60
   seconds (and on its Fetch button), so the remote-tracking branches
   stay fresh. That's all it changes in the repo: no working tree, local
   branch or index. It shows the task files on those branches too, each
   task's newest copy wherever it is, so what a teammate pushed to any
   branch appears without pulling, named by its branch
   (`origin/tasks/<id>`).

## opencode, and mixed teams: committed copies

opencode reads no Claude Code plugins. It reads skill folders, among other
places from a project's `.agents/skills`
([its docs](https://opencode.ai/docs/skills/)). So the project commits
copies of the skills there, and everyone gets them with a pull. Only the
person who makes the copies needs a gittasker checkout; the others need
no access to this repo and install nothing.

### Put the copies in the project

From the project's root, with gittasker checked out somewhere (here
`~/Code/gittasker`):

```bash
sh ~/Code/gittasker/plugins/gittasker/copy-skills.sh
git add .agents/skills
git commit -m "Add the gittasker task skills"
```

That writes `.agents/skills/<skill>/SKILL.md` for the four skills. Then
do steps 2 and 3 of the plugin's section (the project's instructions,
the dashboard). opencode reads the project's `AGENTS.md`, and
`CLAUDE.md` only when there's no `AGENTS.md`; Claude Code reads
`CLAUDE.md`. For both, keep the instructions in `AGENTS.md` and make
`CLAUDE.md` one line, `@AGENTS.md`.

In opencode the skills are offered to the model by their descriptions,
under their bare names, at the next start (opencode loads skills when it
starts). To see what it found: `opencode debug skill`, run in the
project.

### Refresh the copies

After the skills change in gittasker, pull gittasker and run the same
command again in the project, then commit what changed:

```bash
sh ~/Code/gittasker/plugins/gittasker/copy-skills.sh
git add -A .agents/skills
git commit -m "Refresh the gittasker task skills"
```

The copies then match gittasker's skills exactly: changed skills are
replaced, a new one is added, and the copy of a removed one is deleted.
Nothing else in `.agents/skills` is touched. The script takes the
project's folder as an argument when it isn't the current one.

**Never edit a copy.** Each copy says so in a comment under its
frontmatter, which is also how the script knows its own copies: it only
replaces or removes folders with that comment, and it stops, changing
nothing, if a folder with a skill's name is there without it.

To undo: `git rm -r` the four folders.

### Claude Code users in such a project

Claude Code doesn't read `.agents/skills` (checked in 2.1.322). The team
agrees on `.agents/skills`, and the project commits nothing for Claude
Code; whoever uses Claude Code makes a symbolic link of their own in
their checkout, and keeps it out of git. From the project's root:

```bash
mkdir -p .claude
ln -s ../.agents/skills .claude/skills
echo '.claude/skills' >> .git/info/exclude
```

Claude Code follows the link and lists the skills under their bare names
at the next session start (checked: `task-files` and the others appear,
with any other skill in `.agents/skills`).

- **Keeping the link out of git:** `.git/info/exclude` is your own ignore
  file for that clone, so the project stays free of entries for one
  tool. A team that prefers it can add `.claude/skills` (or `.claude`,
  if nothing there is shared) to the project's `.gitignore` instead.
- **If `.claude/skills` already exists** as a real folder with other
  skills, link each skill inside it instead, and ignore those links:

  ```bash
  for s in task-files working-on-tasks managing-tasks orchestrating-tasks; do
    ln -s "../../.agents/skills/$s" ".claude/skills/$s"
    echo ".claude/skills/$s" >> .git/info/exclude
  done
  ```

  A skill added to gittasker later needs its own link.
- **Other worktrees** of the project don't have the link, since it isn't
  committed. They still get the skills: started in a worktree, Claude
  Code also reads the main checkout's `.claude/skills` (checked with a
  worktree inside the main checkout and one outside it; both listed the
  skills). They're the main checkout's copies, so a worktree on a branch
  with newer copies still gets the main checkout's. opencode reads the
  worktree's own committed `.agents/skills`.
- **Turn the plugin off in that project** if you have it installed, or
  every skill is listed twice (`task-files` and `gittasker:task-files`).
  From the project's root:

  ```bash
  claude plugin disable gittasker@gittasker --scope local
  ```

  That writes `"gittasker@gittasker": false` under `enabledPlugins` in
  the project's `.claude/settings.local.json`, your own settings for
  that project (keep it out of git too). To turn it back on:
  `claude plugin enable gittasker@gittasker --scope local`.
- **To undo the link:** `rm .claude/skills` (or the four links), and
  remove the lines from `.git/info/exclude`.

An opencode user has no link, so opencode finds each skill once. With a
link, opencode would find the same skill in both folders and keep one,
by its name.

### What differs between the tools

- **Names:** `gittasker:task-files` from the plugin, `task-files` from a
  skills folder.
- **Updates:** the plugin updates itself from this repo; copies change
  only when someone refreshes and commits them.
- **Worker agents** (`orchestrating-tasks`): Claude Code starts a worker
  with its Agent tool and can message it while it runs. opencode starts
  one with its task tool, waits until it stops, and can only pass
  something on then, by resuming it. The skill says what to do in each.

## Developing the skills

The skills live in this repo, once, in `plugins/gittasker/skills`. Both
tools load them from there in a checkout of this repo, with nothing to
install: Claude Code through the plugin (gittasker's own
`.claude/settings.json` loads it from the checkout), and opencode
through `.agents/skills`, a committed symbolic link to that folder. Edits
apply at the next session start (in Claude Code also after
`/reload-plugins`). Keep them project-agnostic (gittasker's own
conventions go in its `AGENTS.md`) and tool-neutral: where a step
depends on the agent's tool, say what to do in terms any agent can
follow, and name a tool's feature only as an example for that tool.
After editing, run `claude plugin validate .` from the repo root, and
refresh the copies in the projects that have them.
