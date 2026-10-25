---
title: Give task definitions a fixed Markdown structure, like the report
version: 5
type: chore
status: finished
updatedAt: 2026-10-25T14:32:38.631Z
summary: >-
  Added a definition template to `managing-tasks` (`## Definition`, then
  `###` Goal, Context, User's decisions, What to do, Out of scope, Docs,
  Done when; empty sections left out except Goal and Done when; Done when a
  plain list) and made `task-files` show and require it; a convention only,
  not checked by the parser. PR #21.
areas: [repo]
related: [cB6V5JxJlh17qt3YF0ll0]
pr: 21
---

## Definition

### Goal

Every new task's definition follows one Markdown structure, with headings,
the way every report follows the template in `working-on-tasks`. Today the
skills only list what a definition must contain, so each task is laid out
differently: bold labels, numbered bold paragraphs, loose "Done when:"
lists. A fixed structure makes definitions quicker to write, read and
check.

### Context

- The skills are in the `gittasker` plugin, `plugins/gittasker/skills/`
  (see `AGENTS.md`, "Task skills"). They are for any project, so the
  template must not mention gittasker-only details.
- What a definition must contain is in
  `plugins/gittasker/skills/managing-tasks/SKILL.md` ("The definition", in
  "Turning requests into tasks"). The file format, including the body's two
  parts, is in `plugins/gittasker/skills/task-files/SKILL.md` ("File
  format", the example file, and "Creating a task file").
- The report template is in
  `plugins/gittasker/skills/working-on-tasks/SKILL.md` ("The report"): a
  fenced Markdown block with `## Report` and `###` sections, followed by
  "drop sections that would be empty".
- Nothing in the code parses the body: the dashboard shows it as Markdown
  in the task dialog. The only rule is that `## Report` starts the report,
  so the definition must not use that heading.

### User's decisions

- The user's request: "i need task definitions to be better structured,
  add a task about changing the task creation description and use better
  markdown structure in the task body, just like the report does".
- **The parser must not enforce the structure** (the user: "this structure
  should not be enforced by the parser"). It's a convention in the skills
  only: `packages/filesystem/src/content.ts` keeps treating the body as
  free text, and a definition laid out differently (older tasks, other
  projects) stays a valid task file.
- **Done when is a plain list, no checkboxes** (the user: "dont use
  checkboxes for done when"): nobody ticks them, since the definition
  isn't edited once work starts.

### What to do

1. **Write a definition template** in `managing-tasks`, as a fenced
   Markdown block like the report template, with a line on each section.
   My proposal (this task's own definition follows it):

   ```markdown
   ## Definition

   ### Goal

   What the task achieves and why, in a few sentences.

   ### Context

   - What an agent with no context needs: relevant files, earlier tasks
     (by id), how things work today.

   ### User's decisions

   - What the user decided, in their words where it matters.

   ### What to do

   1. The steps or parts of the work, with file paths. Choices made by the
      task's writer are marked as theirs ("my default").

   ### Out of scope

   - What not to do, and follow-ups this task leaves for later.

   ### Docs

   - Which docs to update.

   ### Done when

   - Checkable conditions, including the project's checks.
   ```

   Sections that would be empty are left out, except Goal and Done when.
   Adjust the names or order if something reads better, and record why
   under Decisions in the report.
2. **Make `managing-tasks` require it**: rewrite "The definition" bullet to
   point to the template instead of listing the contents inline.
3. **Update `task-files`** to match: the example file in "File format"
   shows the `## Definition` heading, the "Definition" part of the body
   names the heading and points to the template in `managing-tasks`, and
   "Creating a task file" step 3 says to write it with the template.
4. **Check the other skills** (`working-on-tasks`, `orchestrating-tasks`)
   and `plugins/gittasker/README.md` for anything that describes the
   definition's layout, and keep them consistent.
5. Validate the plugin with `claude plugin validate .` (see `AGENTS.md`
   for which warnings to ignore).

### Out of scope

- Rewriting existing task files to the new structure (my default: finished
  tasks are never edited to change them, and open ones keep their
  definitions).
- Changing the report template or the task file format (frontmatter,
  version).
- Any code change: no parsing, validation or checking of the definition's
  headings in the parser or anywhere else (the user's decision, above);
  the dashboard renders the body as it is.

### Docs

- `AGENTS.md`, if anything there describes the definition's layout (only
  the skills did when this task was written).

### Done when

- `managing-tasks` has a definition template in a fenced block, like the
  report template in `working-on-tasks`, and requires it for new tasks.
- `task-files` shows and names the `## Definition` heading and points to
  the template.
- No skill or README contradicts the template, and the skills say it's a
  convention, not something the parser checks.
- Done when is a plain list in the template, no checkboxes.
- No code changed.
- `claude plugin validate .` passes (apart from the warnings `AGENTS.md`
  says to ignore), and `yarn lint` and `yarn test` pass.

## Report

### Summary

The definition template is in `managing-tasks` (new "The definition"
section), and `task-files` and the plugin README point to it. Skills only;
no code changed. Checks pass; PR #21 is open.

### What was done

- `plugins/gittasker/skills/managing-tasks/SKILL.md`: "The definition"
  bullet now points to the template; new `## The definition` section with
  the template as a fenced block (`## Definition`, then `###` Goal,
  Context, User's decisions, What to do, Out of scope, Docs, Done when),
  the rule to leave out empty sections except Goal and Done when, Done
  when as a plain list (no checkboxes, with the reason), no `## Report` in
  the definition, and a paragraph saying it's a convention the parser
  doesn't check, so older or differently laid out definitions stay valid.
- `plugins/gittasker/skills/task-files/SKILL.md`: the example file shows
  `## Definition` with Goal and Done when; the body's "Definition" part
  names the heading, points to the template and says it's a convention;
  "Creating a task file" step 3 says to use the template.
- `plugins/gittasker/README.md`: the `managing-tasks` row mentions the
  definition template.
- Checked `working-on-tasks`, `orchestrating-tasks` and `AGENTS.md`: none
  describes the definition's layout, so they're unchanged.

### Decisions

- Kept the proposed section names and order: they read well and this
  task's own definition already uses them.
- The template lives in its own `## The definition` section of
  `managing-tasks` (after "Turning requests into tasks"), like "The report"
  in `working-on-tasks`, rather than inside the bullet list. The guidance
  from the old bullet (user's decisions in their words, mark your own
  choices) moved into the template's section lines.
- The `task-files` example shows only Goal and Done when, with a pointer
  line, so the template isn't duplicated in two skills.

### Follow-ups

- None.
