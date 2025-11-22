import json from '@eslint/json'
import { jsonPrettierConfig } from '@monorepo/eslint/src/prettier'
import prettierConfig from 'eslint-config-prettier'
import prettierPlugin from 'eslint-plugin-prettier'
import { defineConfig } from 'eslint/config'

export const jsonConfig = defineConfig({
  plugins: { json, prettier: prettierPlugin },
  language: 'json/json',
  extends: ['json/recommended', prettierConfig],
  rules: {
    'prettier/prettier': ['warn', jsonPrettierConfig],
  },
})

export const jsoncConfig = defineConfig({
  plugins: { json, prettier: prettierPlugin },
  language: 'json/jsonc',
  extends: ['json/recommended', prettierConfig],
  rules: {
    'prettier/prettier': ['warn', jsonPrettierConfig],
  },
})
