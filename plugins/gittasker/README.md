# gittasker plugin

Claude Code skills for keeping a project's tasks as gittasker task files:
one Markdown file per task in `tasks/`, tracked in git, shown live by the
gittasker dashboard.

| Skill | For |
| :- | :- |
| `gittasker:task-files` | The format: ids, frontmatter fields, reading (frontmatter first) and editing task files |
| `gittasker:working-on-tasks` | The agent that owns a task: its `tasks/<id>` branch, status, report, frontmatter, questions, committing and pushing |
| `gittasker:managing-tasks` | Turning the user's requests into tasks, the definition template, the backlog, follow-ups, cancelling |
| `gittasker:orchestrating-tasks` | Handing tasks to worker agents, each in its own worktree (`.agents/worktrees/<id>`) on its `tasks/<id>` branch, review and merge |

A project where one agent works at a time needs the first three; the agent
manages the tasks and works on them. `orchestrating-tasks` is for running
several worker agents; a project that uses it adds `.agents/worktrees/`
to its `.gitignore`, where the workers' worktrees go.

## Use it in another project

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

## Developing the skills

The skills live in this repo; gittasker's own `.claude/settings.json` loads
the plugin from the checkout, so edits apply at the next session start or
after `/reload-plugins`. Keep them project-agnostic (gittasker's own
conventions go in its `AGENTS.md`), and run `claude plugin validate .` from
the repo root after editing.
