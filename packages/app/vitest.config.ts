import { defineProject } from 'vitest/config'

export default defineProject({
  test: {
    name: '@monorepo/app',
    include: ['**/*.vi.test.ts'],
  },
})
