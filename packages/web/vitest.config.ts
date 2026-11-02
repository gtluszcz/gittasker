import viteConfig from '@monorepo/web/vite.config'
import { defineProject, mergeConfig } from 'vitest/config'

export default mergeConfig(
  viteConfig,
  defineProject({
    test: {
      name: '@monorepo/web',
      include: ['**/*.vi.test.ts'],
      // A fixed time zone, so tests of local days (`localDay`) give the
      // same result on every machine
      env: { TZ: 'Europe/Warsaw' },
    },
  })
)
