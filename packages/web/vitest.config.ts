import viteConfig from '@monorepo/web/vite.config'
import { defineProject, mergeConfig } from 'vitest/config'

export default mergeConfig(
  viteConfig,
  defineProject({
    test: {
      name: '@monorepo/web',
      include: ['**/*.vi.test.ts'],
    },
  })
)
