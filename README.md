# Monorepo

A TypeScript monorepo using Yarn workspaces and Turbo for task orchestration.

## Tech Stack

- **Package Manager:** Yarn 4 with workspaces
- **Task Runner:** Turbo
- **Language:** TypeScript 5.9 (strict mode)
- **Frontend:** React 19 + Vite + Tailwind CSS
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

`plugins/gittasker` has the agent skills for task files (see its README):
a Claude Code plugin (`.claude-plugin/marketplace.json` makes this repo
its marketplace), and a script that copies the skills into another
project's `.agents/skills`, for opencode. `.agents/skills` links to them,
so opencode finds them in this repo.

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

## Setup

```bash
nvm use
yarn install
```
