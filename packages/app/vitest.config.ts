import viteConfig from '@monorepo/app/vite.config'
import { defineProject, mergeConfig } from 'vitest/config'

export default mergeConfig(
  viteConfig,
  defineProject({
    test: {
      name: '@monorepo/app',
      include: ['**/*.vi.test.ts'],
    },
  })
)
