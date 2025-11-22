import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    coverage: {
      // We run coverage tests mainly through VSCode and rarely need that
      // through CLI.
      enabled: false,
      // We use `@vitest/coverage-v8` package.
      provider: 'v8',
    },
    projects: ['packages/*'],
  },
})
