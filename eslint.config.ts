import { jsoncConfig, jsonConfig } from '@monorepo/eslint/src/configs/json'
import { tsConfig } from '@monorepo/eslint/src/configs/ts'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig(
  globalIgnores(['.yarn/'], 'Ignore .yarn directory'),
  globalIgnores(['.turbo/'], 'Ignore .turbo directory'),
  globalIgnores(['**/coverage/'], 'Ignore vitest coverage directory'),

  {
    files: ['**/*.ts', '**/*.tsx'],
    extends: [tsConfig],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: __dirname,
      },
    },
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
