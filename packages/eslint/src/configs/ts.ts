import eslint from '@eslint/js'
import { tsPrettierConfig } from '@monorepo/eslint/src/prettier'
import prettierConfig from 'eslint-config-prettier'
import prettierPlugin from 'eslint-plugin-prettier'
import { defineConfig } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export const tsConfig = defineConfig({
  extends: [
    eslint.configs.recommended,
    ...tseslint.configs.strictTypeChecked,
    ...tseslint.configs.stylisticTypeChecked,
    prettierConfig,
  ],
  languageOptions: {
    globals: {
      ...globals.es2022,
    },
  },
  plugins: {
    prettier: prettierPlugin,
  },
  rules: {
    'prettier/prettier': ['warn', tsPrettierConfig],
    '@typescript-eslint/consistent-type-definitions': ['warn', 'type'],
    '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    'no-restricted-imports': [
      'warn',
      {
        // Restrict relative imports
        patterns: ['.*'],
      },
    ],
  },
})
