import eslint from '@eslint/js'
import { tsPrettierConfig } from '@monorepo/eslint/src/prettier'
import prettierConfig from 'eslint-config-prettier'
import prettierPlugin from 'eslint-plugin-prettier'
import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'

export const tsConfig = defineConfig({
  extends: [
    eslint.configs.recommended,
    ...tseslint.configs.strictTypeChecked,
    ...tseslint.configs.stylisticTypeChecked,
    prettierConfig,
  ],
  plugins: {
    prettier: prettierPlugin,
  },
  rules: {
    'prettier/prettier': ['warn', tsPrettierConfig],
  },
})
