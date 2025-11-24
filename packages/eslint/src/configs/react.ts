import { defineConfig } from 'eslint/config'
import globals from 'globals'
import eslintReact from '@eslint-react/eslint-plugin'
import reactHooks from 'eslint-plugin-react-hooks'

export const reactConfig = defineConfig([
  reactHooks.configs.flat.recommended,
  eslintReact.configs['strict-type-checked'],
  {
    languageOptions: {
      globals: {
        ...globals.browser,
      },
    },
    rules: {
      '@eslint-react/naming-convention/use-state': 'off',
    },
  },
])
