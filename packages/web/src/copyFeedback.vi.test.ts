import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCopyFeedback } from '@monorepo/web/src/copyFeedback'
import type { CopyState } from '@monorepo/web/src/copyFeedback'

// A copy button's feedback: the outcome for a moment, then back to idle

describe('createCopyFeedback', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  function setup() {
    const states: CopyState[] = []
    const feedback = createCopyFeedback((state) => {
      states.push(state)
    }, 1000)
    return { states, feedback }
  }

  it('shows copied, then idle once the time has passed', async () => {
    const { states, feedback } = setup()
    await feedback.run(() => Promise.resolve())
    expect(states).toEqual(['copied'])
    vi.advanceTimersByTime(999)
    expect(states).toEqual(['copied'])
    vi.advanceTimersByTime(1)
    expect(states).toEqual(['copied', 'idle'])
  })

  it('shows failed when the copy rejects', async () => {
    const { states, feedback } = setup()
    await feedback.run(() => Promise.reject(new Error('denied')))
    expect(states).toEqual(['failed'])
    vi.advanceTimersByTime(1000)
    expect(states).toEqual(['failed', 'idle'])
  })

  it('starts the time again for a copy while one is shown', async () => {
    const { states, feedback } = setup()
    await feedback.run(() => Promise.resolve())
    vi.advanceTimersByTime(600)
    await feedback.run(() => Promise.reject(new Error('denied')))
    vi.advanceTimersByTime(600)
    expect(states).toEqual(['copied', 'failed'])
    vi.advanceTimersByTime(400)
    expect(states).toEqual(['copied', 'failed', 'idle'])
  })

  it('reports only the latest of copies running at once', async () => {
    const { states, feedback } = setup()
    let finishFirst: () => void = () => undefined
    const first = feedback.run(
      () =>
        new Promise((resolve) => {
          finishFirst = resolve
        })
    )
    await feedback.run(() => Promise.reject(new Error('denied')))
    finishFirst()
    await first
    expect(states).toEqual(['failed'])
  })

  it('reports nothing once disposed', async () => {
    const { states, feedback } = setup()
    await feedback.run(() => Promise.resolve())
    feedback.dispose()
    vi.advanceTimersByTime(1000)
    await feedback.run(() => Promise.resolve())
    expect(states).toEqual(['copied'])
  })
})
