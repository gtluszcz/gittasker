import eslint from '@eslint/js'
import prettierConfig from 'eslint-config-prettier'
import prettierPlugin from 'eslint-plugin-prettier'
import { defineConfig, globalIgnores } from 'eslint/config'
import jsoncParser from 'jsonc-eslint-parser'
import tseslint, { ConfigWithExtends } from 'typescript-eslint'

const prettier = {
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
  eslint.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx'],
    extends: [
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
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      'prettier/prettier': ['warn', prettier],
    },
  } satisfies ConfigWithExtends,
  {
    files: ['**/*.json', '**/*.jsonc'],
    languageOptions: {
      parser: jsoncParser,
    },
    plugins: {
      prettier: prettierPlugin,
    },
    rules: {
      'prettier/prettier': [
        'warn',
        {
          ...prettier,
          trailingComma: 'none', // JSON does not allow trailing commas
          singleQuote: false, // JSON requires double quotes
        },
      ],
    },
  } satisfies ConfigWithExtends
)
