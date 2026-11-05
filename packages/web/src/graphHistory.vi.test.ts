import { describe, expect, it } from 'vitest'
import {
  EMPTY_GRAPH_HISTORY,
  goBack,
  goForward,
  GRAPH_HISTORY_LIMIT,
  pushRoot,
} from '@monorepo/web/src/graphHistory'
import type {
  GraphHistory,
  GraphHistoryEntry,
} from '@monorepo/web/src/graphHistory'

// A Graph pane's history of roots: like a browser tab's

const at = (root: string | undefined, x = 0): GraphHistoryEntry => ({
  root,
  pan: { x, y: 0 },
})

// Picks the roots one after another from `start`, each left with its pan
// `x` set to its position, like the pane does; gives the history and the
// current entry
function walk(
  start: GraphHistoryEntry,
  roots: readonly (string | undefined)[]
) {
  let history: GraphHistory = EMPTY_GRAPH_HISTORY
  let current = start
  roots.forEach((root, index) => {
    history = pushRoot(history, current, root) ?? history
    current = { root, pan: { x: index + 1, y: 0 } }
  })
  return { history, current }
}

describe('pushRoot', () => {
  it('puts the current root on the back list, with its pan', () => {
    expect(pushRoot(EMPTY_GRAPH_HISTORY, at('a', 5), 'b')).toEqual({
      back: [at('a', 5)],
      forward: [],
    })
  })

  it('adds an entry for no root, and from no root', () => {
    expect(pushRoot(EMPTY_GRAPH_HISTORY, at('a'), undefined)).toEqual({
      back: [at('a')],
      forward: [],
    })
    expect(pushRoot(EMPTY_GRAPH_HISTORY, at(undefined), 'a')).toEqual({
      back: [at(undefined)],
      forward: [],
    })
  })

  it('adds nothing for the current root', () => {
    expect(pushRoot(EMPTY_GRAPH_HISTORY, at('a'), 'a')).toBeUndefined()
    expect(pushRoot(EMPTY_GRAPH_HISTORY, at(undefined), undefined)).toBe(
      undefined
    )
  })

  it('drops the forward entries', () => {
    const history = { back: [at('a')], forward: [at('c'), at('d')] }
    expect(pushRoot(history, at('b'), 'e')).toEqual({
      back: [at('a'), at('b')],
      forward: [],
    })
  })

  it('keeps at most the limit, the current entry included, dropping the oldest', () => {
    const roots = Array.from({ length: GRAPH_HISTORY_LIMIT + 10 }, (_, i) =>
      String(i)
    )
    const { history, current } = walk(at(undefined), roots)
    expect(history.back).toHaveLength(GRAPH_HISTORY_LIMIT - 1)
    expect(history.back.length + 1).toBe(GRAPH_HISTORY_LIMIT)
    expect(current.root).toBe(String(GRAPH_HISTORY_LIMIT + 9))
    // The newest are kept, in order
    expect(history.back.at(-1)?.root).toBe(String(GRAPH_HISTORY_LIMIT + 8))
    expect(history.back[0]?.root).toBe('10')
  })
})

describe('goBack and goForward', () => {
  it('have nothing to go to in a new history', () => {
    expect(goBack(EMPTY_GRAPH_HISTORY, at('a'))).toBeUndefined()
    expect(goForward(EMPTY_GRAPH_HISTORY, at('a'))).toBeUndefined()
  })

  it('go back to the previous root, with its pan, and forward again', () => {
    const { history, current } = walk(at('a', 7), ['b', 'c'])
    const back = goBack(history, current)
    expect(back?.entry).toEqual(at('b', 1))
    expect(back?.history).toEqual({ back: [at('a', 7)], forward: [current] })
    if (back === undefined) return
    const twice = goBack(back.history, back.entry)
    expect(twice?.entry).toEqual(at('a', 7))
    expect(twice?.history).toEqual({
      back: [],
      forward: [at('b', 1), current],
    })
    if (twice === undefined) return
    expect(goBack(twice.history, twice.entry)).toBeUndefined()
    const forward = goForward(twice.history, twice.entry)
    expect(forward?.entry).toEqual(at('b', 1))
    expect(forward?.history).toEqual({ back: [at('a', 7)], forward: [current] })
  })

  it('keep the pan the view had when it was left', () => {
    const history = { back: [at('a')], forward: [] }
    // Panned on b since it was picked
    const back = goBack(history, at('b', 42))
    expect(back?.history.forward).toEqual([at('b', 42)])
  })

  it('drop the forward entries when a new root is picked after going back', () => {
    const { history, current } = walk(at('a'), ['b', 'c'])
    const back = goBack(history, current)
    if (back === undefined) throw new Error('no back')
    const picked = pushRoot(back.history, back.entry, 'd')
    expect(picked).toEqual({ back: [at('a'), at('b', 1)], forward: [] })
  })
})
