import type { Config } from 'prettier'

export const tsPrettierConfig: Config = {
  semi: false,
  trailingComma: 'es5',
  singleQuote: true,
  printWidth: 80, // Adjust ruller in .vscode/settings.json (editor.rulers)
  tabWidth: 2,
  useTabs: false,
  arrowParens: 'always',
  endOfLine: 'lf',
}

export const jsonPrettierConfig: Config = {
  ...tsPrettierConfig,
  trailingComma: 'none',
  singleQuote: false,
}
