import { defineProject } from 'vitest/config'

export default defineProject({
  test: {
    name: '@monorepo/server',
    include: ['**/*.vi.test.ts'],
  },
})
