import { describe, expect, it } from 'vitest'
import type { FetchStateDto } from '@monorepo/server/src/messages'
import { ago, fetchNote, msUntilAgoChanges } from '@monorepo/web/src/fetchNote'

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

describe('ago', () => {
  it('says "just now" under a minute', () => {
    expect(ago(0)).toBe('just now')
    expect(ago(59_999)).toBe('just now')
  })

  it('counts whole minutes, rounded down', () => {
    expect(ago(MINUTE)).toBe('1 min ago')
    expect(ago(2 * MINUTE - 1)).toBe('1 min ago')
    expect(ago(2 * MINUTE)).toBe('2 min ago')
    expect(ago(HOUR - 1)).toBe('59 min ago')
  })

  it('counts hours from 60 minutes', () => {
    expect(ago(HOUR)).toBe('1 hr ago')
    expect(ago(2 * HOUR - 1)).toBe('1 hr ago')
    expect(ago(DAY - 1)).toBe('23 hr ago')
  })

  it('counts days from 24 hours', () => {
    expect(ago(DAY)).toBe('1 day ago')
    expect(ago(2 * DAY)).toBe('2 days ago')
    expect(ago(40 * DAY)).toBe('40 days ago')
  })

  it('takes a time in the future as just now', () => {
    expect(ago(-5 * MINUTE)).toBe('just now')
  })
})

describe('msUntilAgoChanges', () => {
  it('is the rest of the current minute, hour or day', () => {
    expect(msUntilAgoChanges(0)).toBe(MINUTE)
    expect(msUntilAgoChanges(20 * SECOND)).toBe(40 * SECOND)
    expect(msUntilAgoChanges(MINUTE)).toBe(MINUTE)
    expect(msUntilAgoChanges(59 * MINUTE + 30 * SECOND)).toBe(30 * SECOND)
    expect(msUntilAgoChanges(HOUR + 10 * MINUTE)).toBe(50 * MINUTE)
    expect(msUntilAgoChanges(23 * HOUR + 59 * MINUTE)).toBe(MINUTE)
    expect(msUntilAgoChanges(DAY + HOUR)).toBe(23 * HOUR)
  })

  it('waits out a time in the future, then its first minute', () => {
    expect(msUntilAgoChanges(-5 * SECOND)).toBe(65 * SECOND)
  })

  it('always lands on a change of the text', () => {
    for (const elapsed of [
      0,
      1,
      59_999,
      MINUTE,
      7 * MINUTE + 123,
      HOUR - 1,
      HOUR,
      5 * HOUR + 17 * MINUTE,
      DAY - 1,
      DAY,
      3 * DAY + 5 * HOUR,
    ]) {
      const wait = msUntilAgoChanges(elapsed)
      expect(wait).toBeGreaterThan(0)
      expect(ago(elapsed + wait - 1)).toBe(ago(elapsed))
      expect(ago(elapsed + wait)).not.toBe(ago(elapsed))
    }
  })
})

describe('fetchNote', () => {
  const at = '2026-11-12T10:00:00.000Z'
  const now = Date.parse(at)
  const state = (changes: Partial<FetchStateDto>): FetchStateDto => ({
    running: false,
    lastSuccessAt: null,
    error: null,
    ...changes,
  })

  it('says how long ago the last successful fetch ended, with the exact time on hover', () => {
    const note = fetchNote(state({ lastSuccessAt: at }), now + 30 * SECOND)
    expect(note.text).toBe('Fetched just now')
    expect(note.alarm).toBe(false)
    // The web's tests run in Europe/Warsaw
    expect(note.title).toMatch(/^Last fetched .*11:00:00/)
    expect(note.title).toContain('2026')

    expect(fetchNote(state({ lastSuccessAt: at }), now + 3 * MINUTE).text).toBe(
      'Fetched 3 min ago'
    )
  })

  it('says "Fetching…" and no time before the first fetch ends', () => {
    const note = fetchNote(state({ running: true }), now)
    expect(note.text).toBe('Fetching…')
    expect(note.alarm).toBe(false)
    expect(note.title).not.toMatch(/\d/)
  })

  it('says "Fetching…" while a later fetch runs, the last time on hover', () => {
    const note = fetchNote(
      state({ running: true, lastSuccessAt: at, error: 'Offline' }),
      now + 5 * MINUTE
    )
    expect(note.text).toBe('Fetching…')
    expect(note.alarm).toBe(false)
    expect(note.title).toMatch(/^Last fetched .*11:00:00/)
  })

  it('raises the alarm after a failed fetch, with git’s reason and the last success on hover', () => {
    const note = fetchNote(
      state({ lastSuccessAt: at, error: 'fatal: Could not read from remote' }),
      now + 5 * MINUTE
    )
    expect(note.text).toBe('Fetch failed')
    expect(note.alarm).toBe(true)
    expect(note.title).toContain('fatal: Could not read from remote')
    expect(note.title).toMatch(/Last fetched .*11:00:00/)
  })

  it('says so when no fetch has succeeded since the project was opened', () => {
    const note = fetchNote(state({ error: 'No access' }), now)
    expect(note.text).toBe('Fetch failed')
    expect(note.title).toBe(
      'No access\n\nNot fetched since the project was opened'
    )
  })

  it('goes back to the usual note after the next success', () => {
    const note = fetchNote(state({ lastSuccessAt: at }), now + MINUTE)
    expect(note).toMatchObject({ text: 'Fetched 1 min ago', alarm: false })
  })
})
