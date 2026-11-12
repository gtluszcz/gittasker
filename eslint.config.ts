import { jsoncConfig, jsonConfig } from '@monorepo/eslint/src/configs/json'
import { tsConfig } from '@monorepo/eslint/src/configs/ts'
import { reactConfig } from '@monorepo/eslint/src/configs/react'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig(
  globalIgnores(['.yarn/'], 'Ignore .yarn directory'),
  globalIgnores(['.turbo/'], 'Ignore .turbo directory'),
  globalIgnores(['**/coverage/'], 'Ignore vitest coverage directory'),
  globalIgnores(['**/dist/'], 'Ignore built distribution files'),
  globalIgnores(
    ['.claude/worktrees/', '.agents/worktrees/'],
    'Ignore agent worktrees'
  ),
  globalIgnores(['packages/app/release/'], 'Ignore packaged Electron app'),

  {
    files: ['**/*.ts', '**/*.tsx'],
    extends: [tsConfig],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },

  {
    files: ['**/*.tsx'],
    extends: [reactConfig],
  },

  {
    files: ['**/*.json'],
    extends: [jsonConfig],
  },

  {
    // All the .json files inside .vscode are in fact jsonc.
    files: ['**/*.jsonc', '.vscode/*.json'],
    extends: [jsoncConfig],
  }
)
