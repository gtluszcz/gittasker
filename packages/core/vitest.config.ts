import { defineProject } from 'vitest/config'

export default defineProject({
  test: {
    name: '@monorepo/core',
    include: ['**/*.vi.test.ts'],
  },
})
