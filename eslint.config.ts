import eslint from '@eslint/js'
import json from '@eslint/json'
import prettierConfig from 'eslint-config-prettier'
import prettierPlugin from 'eslint-plugin-prettier'
import { Config as PrettierConfig } from 'prettier'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint, { ConfigWithExtends } from 'typescript-eslint'

const prettier: PrettierConfig = {
  semi: false,
  trailingComma: 'es5',
  singleQuote: true,
  printWidth: 80, // Adjust ruller in .vscode/settings.json (editor.rulers)
  tabWidth: 2,
  useTabs: false,
  arrowParens: 'always',
  endOfLine: 'lf',
}

export default defineConfig(
  globalIgnores(['.yarn/'], 'Ignore .yarn directory'),
  globalIgnores(['.turbo/'], 'Ignore .turbo directory'),

  // lint TS and JS files
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx'],
    extends: [
      eslint.configs.recommended,
      ...tseslint.configs.strictTypeChecked,
      ...tseslint.configs.stylisticTypeChecked,
      prettierConfig,
    ],
    plugins: {
      prettier: prettierPlugin,
    },
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: __dirname,
      },
    },
    rules: {
      'prettier/prettier': ['warn', prettier],
    },
  } satisfies ConfigWithExtends,

  // lint JSON files
  {
    files: ['**/*.json'],
    ignores: ['package-lock.json'],
    plugins: { json, prettier: prettierPlugin },
    language: 'json/json',
    extends: ['json/recommended', prettierConfig],
    rules: {
      'prettier/prettier': [
        'warn',
        {
          ...prettier,
          trailingComma: 'none',
          singleQuote: false,
        } satisfies PrettierConfig,
      ],
    },
  },

  // lint JSONC files
  {
    files: ['**/*.jsonc', '.vscode/*.json'],
    plugins: { json, prettier: prettierPlugin },
    language: 'json/jsonc',
    extends: ['json/recommended', prettierConfig],
    rules: {
      'prettier/prettier': [
        'warn',
        {
          ...prettier,
          trailingComma: 'none',
          singleQuote: false,
        } satisfies PrettierConfig,
      ],
    },
  }
)
