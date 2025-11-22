import { jsoncConfig, jsonConfig } from '@monorepo/eslint/src/configs/json'
import { tsConfig } from '@monorepo/eslint/src/configs/ts'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig(
  globalIgnores(['.yarn/'], 'Ignore .yarn directory'),
  globalIgnores(['.turbo/'], 'Ignore .turbo directory'),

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
    files: [
      '**/*.jsonc',
      // All json files inside .vscode are in fact jsonc
      '.vscode/*.json',
    ],
    extends: [jsoncConfig],
  }
)
