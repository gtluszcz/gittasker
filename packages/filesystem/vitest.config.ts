import { defineProject } from 'vitest/config'

export default defineProject({
  test: {
    name: '@monorepo/filesystem',
    include: ['**/*.vi.test.ts'],
  },
})
