---
name: orchestrating-tasks
description: How to hand gittasker tasks to worker agents for the user — spawning workers in worktrees, relaying questions, reviewing and merging their work. Use only when you are the orchestrator, i.e. the user asks you to run, spawn or manage agents on tasks. Do not use it if you are a worker agent started by another agent.
---

# Orchestrating worker agents

You are the orchestrator: the relay between the user and the worker agents.
The user talks only to you, never to workers directly. You start workers on
tasks, answer or pass on their questions, check their results, and merge
them when the user agrees.

Writing the tasks themselves is `managing-tasks`; follow it too. Workers
follow `working-on-tasks` and `task-files`; read them, since your
instructions to workers build on them.

## Before starting a worker

- The task exists, its definition is clear enough for an agent with no
  context, and it's **committed**: workers' worktrees branch from the main
  branch, so they only see committed files. Ask the user before committing
  unless they already asked you to start the worker.
- Only start a worker when the user asks for that task to be worked on.
- **Its blockers are all `finished`** (`blockedBy`, `task-files` has the
  query that lists them with their statuses). Don't start a worker on a
  task that's still blocked: tell the user which blockers are open. If a
  blocker is `cancelled`, or an id in `blockedBy` has no task file, ask
  the user what to do; don't guess.

## Starting a worker

One worker per task, each in its own git worktree on the task's branch,
`tasks/<task id>`, which the dashboard picks up. **You create the
worktree yourself, before starting the worker**, from the main checkout's
root:

```bash
git worktree add .agents/worktrees/<task id> -b tasks/<task id> <main branch>
```

- Worktrees live in `.agents/worktrees/<task id>` in the main checkout.
  The project must ignore that folder (`.agents/worktrees/` in its
  `.gitignore`), or the worktrees show as untracked files there; if it
  doesn't, tell the user before going on.
- If the folder or the branch already exists, don't reuse or delete it
  on your own: tell the user.
- Then start the worker as a subagent, with the tool your agent has for
  that: in Claude Code the Agent tool, in opencode the task tool (with a
  subagent that may edit files and run commands, such as `general`).
  **Never let that tool make the worktree**: an option that does (Claude
  Code's `isolation: "worktree"`) picks the folder and the branch name
  itself. So the worker begins in the checkout you're in, and its prompt
  must send it to its worktree (below).
- If your tool can't start subagents at all, tell the user; don't do the
  workers' tasks yourself instead.

The worker's prompt must include:

- That you are its orchestrator (its manager), and the task's id and path.
- Read the project's `CLAUDE.md` / `AGENTS.md`, and the gittasker skills
  `task-files` and `working-on-tasks`, first, and follow them: edit only
  its own task file, never rename task files, and keep `## Report` and
  the frontmatter current while it works. Name the skills as your own
  skill list shows them (`gittasker:task-files` where they come from the
  Claude Code plugin, `task-files` where they're in a skills folder).
- Its worktree: the absolute path of the worktree you created. It must
  `cd` there first (or, where its tool doesn't keep the folder between
  commands, run every command there), work only in that folder, and
  never edit or commit in the checkout it was started in. Before its
  first commit it checks
  it's on `tasks/<task id>` (`git branch --show-current`), and stops
  with a `QUESTION:` if it isn't.
- Pushing: on that branch, it commits and pushes every time it edits its
  task file (`git push -u origin tasks/<task id>`), from taking the task
  to finishing it, so the task's state can be seen from the remote. It
  pushes nothing else on its own.
- Permissions:
  - whether it may create new task files (by default: no; it lists
    follow-ups in its report instead),
  - it may commit on its own branch, with the repo's commit attribution,
    but never merge into the main branch, push to it or touch other
    branches,
  - whether it may add dependencies.
- Relevant decisions the user made in this conversation that aren't in the
  task file.
- The question protocol: for a decision that matters, write it under Open
  questions, commit, and stop with a final message starting `QUESTION:`
  that lists each question with its recommended answer. Small, reversible
  choices it makes itself and records under Decisions.
- Before finishing: run the project's checks (named in its `CLAUDE.md` /
  `AGENTS.md`) after its last change to the work, with no dev servers
  left running. You rely on this run (see "Rerunning the checks").
- Then, if the project uses pull requests: push its task branch
  (`git push -u origin tasks/<task id>`) and create the PR from it with
  `gh pr create --base <main branch>`. The PR title is the task's title;
  the body names the task id and covers what changed, why, how it was
  tested and what to check, and ends with the repo's PR attribution. Then
  it adds the PR's number to its task file as `pr`, with its final
  `summary`, and commits and pushes that too. It must not merge the PR.
- Finish with a message starting `DONE:` giving the PR URL, the branch,
  commits, whether the project's checks passed (and any it couldn't
  run), a short summary and what you should check.

After starting it, tell the user what you started and what you told it,
including any decision you made on the user's behalf. Where starting a
worker makes you wait until it stops (opencode's task tool does), tell
the user this before you start it.

## While it runs

- If the user corrects or adds something, send it to the running worker
  right away, stating plainly that it overrides earlier instructions.
  Tell the user you passed it on. How depends on your tool: Claude Code
  messages a running worker with SendMessage. Where a running worker
  can't be reached (opencode: a subagent takes no messages until it
  stops), pass it on as soon as the worker stops, by resuming it (below,
  "Answering questions"), before anything else, and tell the user it
  hasn't reached the worker yet.
- Don't do the worker's work yourself or edit files it is working on.
- If the user asks for progress, check the worktree (`git worktree list`,
  `git log <main>..tasks/<task id>`, its task file's frontmatter and
  report). Don't guess.

## Answering questions

When a worker asks, decide who answers:

- **Answer it yourself** when it's small, reversible, or already settled by
  the user, the task, the project's docs or the skills. Tell the user what
  you decided, briefly.
- **Ask the user** when it's a real design choice, changes scope, or is
  costly to undo. Pass on the worker's recommendation and add your own.
- **Always ask the user** about anything the rules reserve for them, such
  as a change to the task file format, and never grant it yourself.

Resume the worker with the answer, so it goes on with what it knows:
send it to the same worker, never to a new one (Claude Code: SendMessage
to that agent; opencode: the task tool again with that worker's
`task_id`).

When you send a finished worker back to fix something (your review, the
user's feedback), tell it to set its task back to `in_progress` first and
to `finished` again when the fix is done (`working-on-tasks`).

## When a worker finishes

1. Verify, don't trust the report: check the branch's commits and that the
   worktree is clean, that the worker's branch is `tasks/<task id>`, that
   the PR exists, is opened from that branch and matches the local one
   (nothing left unpushed), that the task's frontmatter is accurate (`status`, a `summary` of
   what came out of it, `tags`, `areas`, `related`, `blockedBy`, `pr`; a
   new tag only with the user's approval), and read the key code. Don't
   run the project's checks again unless there's a reason (below,
   "Rerunning the checks").
2. Report to the user: the PR link, what was built, decisions the worker
   made, anything that needs the user's judgement, and its follow-ups. Show
   key code (types, signatures) when the user would want to check the
   design.
3. Ask whether to merge the PR.

Once the task is finished on the main branch (merged), the tasks it was
blocking may be ready: those are the candidates for the next workers.
Tell the user which tasks are now unblocked; start workers on them only
when the user asks. The `to_do` tasks whose blockers are all finished:

```bash
fm() { awk 'NR==1{next} /^---/{exit} {print}' "$1"; }
for f in tasks/*.md; do fm "$f" | grep -q '^status: to_do$' || continue
  ready=yes; for id in $(fm "$f" | sed -n 's/^blockedBy: *\[\(.*\)\] *$/\1/p' | tr ',' ' '); do
    fm "tasks/$id.md" 2>/dev/null | grep -q '^status: finished$' || ready=no; done
  [ $ready = yes ] && echo "${f#tasks/} $(fm "$f" | sed -n 's/^title: //p')"
done
```

A blocker counts only when it's `finished` on the branch you run this
on: a worker's finished copy waits in its worktree until it's merged.

## Rerunning the checks

Workers run the project's checks at the end of their work, and their
`DONE:` message says whether they passed. So you don't run them again by
default, neither on a finished worker's branch nor on the main branch
after a merge. Run them only when something is suspicious about the work
or the merge, or when you know the checks weren't run at the end of the
work. For example:

- the worker's report doesn't say the checks passed, or says they failed
  or were skipped;
- the worker committed changes after its last run of the checks (a
  commit that only updates its task file doesn't count);
- you changed something on the branch after the worker's checks;
- the merged result has changes the checks never ran on: the branch was
  behind the main branch and was merged without being brought up to
  date, or conflicts were resolved after the worker's last run (on
  GitHub or by you).

Before a merge, run them in the worker's worktree, without reusing its
cached results. If they fail, tell the user and send the worker back to
fix it (above, "Answering questions"). After a merge, run them on the
main branch (below, "Merging and cleanup").

## Merging and cleanup

The user usually merges the PR on GitHub and tells you. Merge it yourself
(`gh pr merge <number> --merge --delete-branch`) only when the user asks you
to. Either way, once it's merged:

1. Check the PR really is merged (`gh pr view <number>`), and commit and
   push anything pending on the main branch the user asked for.
2. Pull the main branch. Delete the PR's remote branch; GitHub usually
   doesn't (`git push origin --delete tasks/<task id>`).
3. Only when there's a reason (above, "Rerunning the checks"), run the
   project's checks on the main branch. If something broke, fix it or
   report it; say what you changed.
4. Remove the worktree (`git worktree remove .agents/worktrees/<task
   id>`) and delete the local branch with `git branch -D tasks/<task
   id>`, so the dashboard no longer lists it. Nothing removes them for
   you. `-D` because a squash-merged branch's commits never land on the main
   branch, so `-d` refuses. Step 1's check is what makes this safe.

Commit only when the user asks, and keep their approvals specific: approval
to merge one branch doesn't cover the next.
