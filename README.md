# gittasker

A dashboard for work done by several coding agents at once. Each task is one
Markdown file in the project's `tasks/` folder, tracked in git, and each agent
works in its own git worktree. gittasker watches the worktrees and the
`origin` remote's branches and shows every task's state live, so git stays
the only source of truth for both the code and the tasks.

It's a desktop app (Electron, macOS) that can also run as a plain server
with the dashboard in a browser. It's in development: the tasks in this
repo's own `tasks/` folder are how it's built.

## How it works

- **Task files:** one file per task, `tasks/<id>.md`, with frontmatter
  (title, type, status, summary, areas, tags, blockers, pull request) and
  a body with the task's definition and the agent's report.
- **Worktrees:** an agent works on its task in its own worktree, on the
  branch `tasks/<id>`, and commits its task file as it goes. gittasker
  finds the worktrees with `git worktree list` and watches their files.
- **Remote branches:** while a project is open, gittasker runs `git fetch`
  on `origin` every 60 seconds and reads the task files on its branches
  straight from git's objects, so teammates see each other's tasks without
  pulling. That fetch is the only thing it changes in a repository;
  everything else is read only.
- **Views:** a Board (columns by status, with filters and sections) and a
  Graph of which tasks block which, in panes that can be split and saved
  as profiles, in a light and a dark theme.
- **Agent skills:** `plugins/gittasker` has the skills that teach an agent
  the task file format and the workflow (see its README). It's a Claude
  Code plugin, and a script copies the skills into another project's
  `.agents/skills`, for opencode and other tools.

A task file starts like this:

```markdown
---
title: Fetch the project's remote every 60 seconds
version: 8
type: feature
status: in_progress
updatedAt: 2026-11-12T10:09:57.962Z
createdAt: 2026-11-12T09:32:28.538Z
summary: >-
  What was done, kept up to date by the agent that owns the task.
areas: [server, web]
blockedBy: []
---

## Definition
```

## Setup

```bash
nvm use
yarn install
```

## Running

```bash
yarn workspace @monorepo/app dev      # the app, with hot reload
yarn workspace @monorepo/app package  # a macOS .dmg in packages/app/release
```

To run the server alone and open the dashboard in a browser:

```bash
yarn workspace @monorepo/web build:browser
yarn workspace @monorepo/server dev   # http://localhost:3000
```

A fresh install has no projects. Add one in the app, or by path with the
server's API (any folder inside a git repository):

```bash
curl -X POST localhost:3000/api/projects \
  -H 'Content-Type: application/json' -d "{\"path\": \"$PWD\"}"
```

## Tech stack

- **Language:** TypeScript 5.9 (strict mode)
- **App:** Electron
- **Frontend:** React 19 + Vite + Tailwind CSS
- **Server:** Express + WebSocket
- **Package manager:** Yarn 4 with workspaces
- **Task runner:** Turbo
- **Testing:** Vitest
- **Linting:** ESLint 9 (flat config) + Prettier

## Structure

```
packages
├── app
├── eslint
├── filesystem
├── server
├── tsconfig
└── web
```

- **app** - Electron app that runs the server and opens the web in a window
- **web** - React + Vite web application with Tailwind CSS
- **filesystem** - Watches git worktrees and their `tasks/` files on disk
- **server** - Express + WebSocket server exposing the filesystem state to web,
  and serving the built web app
- **eslint** - Shared ESLint configurations for TypeScript, React, and JSON
- **tsconfig** - Shared TypeScript configurations

`plugins/gittasker` has the agent skills (above), and `.agents/skills`
links to them, so opencode finds them in this repo. `AGENTS.md` has what
the code alone won't tell an agent working here.

## Scripts

### Linting

```bash
yarn lint
```

Runs the TypeScript check and ESLint via Turbo in every package and in the
root. ESLint configuration:
- Root config in `eslint.config.ts` using flat config format
- Shared configs from `@monorepo/eslint` for TypeScript, React, and JSON
- Prettier integration for formatting (no semicolons, single quotes)

### Testing

```bash
yarn test
```

Runs Vitest via Turbo. Configuration:
- Root `vitest.config.ts` defines multi-project setup (`packages/*`)
- Each package has its own `vitest.config.ts`
- Test files use pattern `*.vi.test.ts`
- Coverage via `@vitest/coverage-v8` (available but disabled by default)

## Licence

There is no licence. The source is public to read, and all rights are
reserved: it may not be copied, changed or redistributed without
permission.
