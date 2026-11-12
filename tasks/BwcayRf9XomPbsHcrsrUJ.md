---
title: Make the task skills installable in opencode
version: 8
type: chore
status: in_progress
updatedAt: 2026-11-12T10:20:30.108Z
createdAt: 2026-11-12T09:46:02.757Z
summary: >-
  A developer who uses opencode instead of Claude Code gets the four
  gittasker task skills as copies committed in the shared project's
  .agents/skills folder, refreshed with one command, and can follow
  them; the Claude Code plugin keeps working as it does.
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
- The repo is private, and the colleague has no access to it. With
  committed copies (below) they don't need any.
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
- **Committed copies:** the skills reach the colleague as copies
  committed in the project both developers work on, so a pull is all it
  takes: "i can install skills myself to repo and just push so he
  receives them", then "lets go with commited copies".
- **In `.agents/skills`**, not `.claude/skills`: "it needs to be in
  .agents/skills not in .claude/skills because he uses opencode".
- **The team agrees on `.agents`; a Claude Code user links to it
  themselves:** "i'd then add a local symbolic link pointing from
  .claude/skills to ../.agents/skills", and "I'd expect the teammates
  both agree to use .agents folder if one uses claude he should create
  his symlink and ignore .claude". So the project commits only
  `.agents/skills`; the link is each Claude Code user's own, on their
  machine, never committed.
- The user can still give the colleague read access to this repo ("i can
  give my colleague access to gittasker repo if he needs that for
  installing skills"), but the documented route mustn't need it.

### Behaviour

- The documented route for a project shared with an opencode user:
  someone with a gittasker checkout (the user) puts copies of the four
  skills in that project's `.agents/skills/<skill>/` and commits them;
  everyone else gets them with a pull, and opencode offers them to the
  model by their descriptions. The opencode user needs no access to
  this repo and installs nothing.
- Putting the copies there, and refreshing them after the skills change,
  is one documented command run from the project (my default), never
  copying files one by one. A refresh makes the copies match the
  skills exactly, also when a skill was added or removed, and touches
  nothing else in `.agents/skills`.
- A copy says where it came from and that it's a copy, refreshed with
  that command, so nobody edits it in place (my default; without
  changing how the skill reads).
- The shared project commits nothing for Claude Code: only
  `.agents/skills`. Someone who uses Claude Code there makes their own
  relative symbolic link, `.claude/skills` pointing to
  `../.agents/skills`, and keeps it out of git; the docs give the
  commands for both, and for undoing them. (Claude Code doesn't read
  `.agents/skills` itself: checked on 2026-11-12 in version 2.1.322,
  whose docs don't list the folder and whose only use of it is an
  importer for Cursor setups.)
- How the link is kept out of git is documented with a default (mine:
  the user's own ignore file for that checkout, so the shared project
  stays free of tool-specific entries; the alternative, the project
  ignoring `.claude`, is named for teams that prefer it).
- Check in a real Claude Code, and document what you find: that it
  follows the link and lists the four skills; what to do when
  `.claude/skills` already exists as a real folder with other skills
  (my default: link each skill folder instead of the whole folder);
  and whether an agent working in another git worktree of the project,
  where the uncommitted link doesn't exist, still gets the skills.
- A Claude Code user with the link turns the gittasker plugin off in
  that project, or every skill is listed twice (`task-files` and
  `gittasker:task-files`); the docs say how.
- An opencode user has no link, so opencode finds each skill once.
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
  (committing the copies, refreshing them, what differs, e.g. the
  skills' names), and a description that no longer calls them Claude
  Code skills only.
- `AGENTS.md`: where the skills live and how each tool loads them in
  this repo, and what to check after editing a skill.

### Done when

- The steps were followed for a project outside this repo: the copies
  were put in its `.agents/skills`, a real opencode listed the four
  skills there, and a refresh after a change to a skill updated the
  copies; and a real opencode lists the skills in a checkout of this
  repo. If something can't be checked
  (e.g. no model provider to run a session with), the report says
  exactly what wasn't.
- `claude plugin validate .` passes as before, and the skills still load
  in Claude Code as `gittasker:<skill>`.
- No skill tells an opencode agent to use a tool it doesn't have,
  without saying what to do instead.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

Work started: reading the skills and checking how opencode and Claude
Code find skill folders.
