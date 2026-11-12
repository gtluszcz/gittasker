---
title: Make the task skills installable in opencode
version: 8
type: chore
status: to_do
updatedAt: 2026-11-12T09:48:38.895Z
createdAt: 2026-11-12T09:46:02.757Z
summary: >-
  A developer who uses opencode instead of Claude Code can install the
  four gittasker task skills in a project, keep them up to date and
  follow them, with documented steps; the Claude Code plugin keeps
  working as it does.
areas: [repo]
related: [KxnNpvf7XFpsPbFvpSY7g]
blockedBy: [KxnNpvf7XFpsPbFvpSY7g]
---

## Definition

### Goal

The user's colleague works with opencode, not Claude Code. They must be
able to install the gittasker task skills (`task-files`,
`working-on-tasks`, `managing-tasks`, `orchestrating-tasks`) and work by
them, so both developers' agents keep tasks the same way.

### Context

- Today the skills ship only as a Claude Code plugin: this repo is a
  Claude Code marketplace, and the plugin's README explains installing
  it through Claude Code's settings or its `/plugin` commands. opencode
  reads neither plugins nor marketplaces.
- What opencode does read, from its docs
  (https://opencode.ai/docs/skills/, read on 2026-11-12; check it again,
  it changes): skill folders with a `SKILL.md`, in a project's
  `.opencode/skills`, `.claude/skills` or `.agents/skills`, or globally
  in `~/.config/opencode/skills`, `~/.claude/skills` or
  `~/.agents/skills`; and a `skills` list in `opencode.json` of extra
  folders (relative, `~/` or absolute) or `https://` catalogs with an
  `index.json`. It names no way to install straight from a git repo.
  A skill needs a `description` to be offered to the model; its id comes
  from its folder, so the skills would be `task-files` and so on, with
  no `gittasker:` prefix.
- A community installer, `npx skills add <owner>/<repo>`, copies skills
  from a GitHub repo for many agents, opencode among them. Not checked:
  whether it finds skills under this repo's plugin folder, and whether
  it works with a private repo.
- The repo is private. The colleague doesn't have access yet; the user
  will give them read access if installing needs it (below).
- The skills' text is mostly tool-neutral, but `orchestrating-tasks`
  names Claude Code's own tools for starting a worker and messaging it,
  and the docs call the skills Claude Code skills and refer to them as
  `gittasker:<skill>`.
- Task KxnNpvf7XFpsPbFvpSY7g rewrites parts of the skills (task
  branches, pushing, how a worker's worktree is made). This task waits
  for it, so the two don't edit the same text at once.

### User's decisions

- "my colleague uses opencode and not claude, make sure he also can
  install my skills".
- It's a task of its own, separate from KxnNpvf7XFpsPbFvpSY7g.
- "i can give my colleague access to gittasker repo if he needs that
  for installing skills": so the install may rely on read access to
  the repo, and the docs say when it's needed.

### Behaviour

- With the documented steps, someone with opencode and read access to
  the repo gets all four skills into a project of their own, and opencode
  offers them to the model by their descriptions.
- The steps say how they get later changes to the skills (my default:
  one command or none, never copying files by hand each time).
- Working in a checkout of this repo with opencode, the four skills are
  available without installing anything, as they are in Claude Code, and
  an edit to a skill is what opencode loads next (my default).
- There's one copy of each skill's text in the repo. Both tools read the
  same files; nothing has to be edited twice.
- The skills read correctly in either tool: where a step depends on the
  tool (starting a worker agent, sending it a message, reloading the
  skills), the text says what to do in terms either agent can follow,
  naming a tool's own feature only as an example for that tool. Skills
  refer to each other by names that resolve in both.
- The project instructions the skills rely on (`AGENTS.md` /
  `CLAUDE.md`) are read by both tools in this repo; say so in the docs,
  or fix it if they aren't.
- Claude Code users notice nothing: the plugin installs, validates and
  loads as before, under the same skill names.

### Out of scope

- The dashboard, the server and the app.
- Other agents (Codex, Cursor and so on), beyond not making them harder.
- Making the repo public, or publishing the skills anywhere else.
- Changing what the skills tell agents to do, beyond tool-neutral
  wording.

### Docs

- The plugin's README: an opencode section next to the Claude Code one
  (install, update, what differs, e.g. the skills' names), and a
  description that no longer calls them Claude Code skills only.
- `AGENTS.md`: where the skills live and how each tool loads them in
  this repo, and what to check after editing a skill.

### Done when

- The install and update steps were followed in a real opencode, in a
  project outside this repo, and the four skills were listed there; and
  the same in a checkout of this repo. If something can't be checked
  (e.g. no model provider to run a session with), the report says
  exactly what wasn't.
- `claude plugin validate .` passes as before, and the skills still load
  in Claude Code as `gittasker:<skill>`.
- No skill tells an opencode agent to use a tool it doesn't have,
  without saying what to do instead.
- `yarn lint` and `yarn test` pass.
