import { describe, it, expect } from 'vitest'
import { add } from '@monorepo/core/src/math'

describe('math tests', () => {
  it('should add numbers correctly', () => {
    expect(add(1, 1)).toBe(2)
  })
})
