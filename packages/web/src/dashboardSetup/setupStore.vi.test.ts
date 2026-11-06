import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { serializeSetup } from '@monorepo/web/src/dashboardSetup/parseSetup'
import {
  createSetupStore,
  loadSetup,
} from '@monorepo/web/src/dashboardSetup/setupStore'
import type { PaneScreen } from '@monorepo/web/src/paneScreen'
import { resizeSplit, singlePane, splitPane } from '@monorepo/web/src/paneTree'
import { INITIAL_PANE } from '@monorepo/web/src/paneViews'

const start = singlePane(INITIAL_PANE)
const split = splitPane(start, '1', 'row').tree

// A store on `screen`, with the texts it wrote
function storeOf(screen: PaneScreen = start, unreadable?: string) {
  const write = vi.fn((_text: string) => Promise.resolve())
  const store = createSetupStore({ screen, unreadable }, write)
  return { store, write }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('loadSetup', () => {
  it('opens with one board pane when nothing is stored', () => {
    expect(loadSetup(null)).toEqual({ screen: start, unreadable: undefined })
    expect(console.error).not.toHaveBeenCalled()
  })

  it('opens with what’s stored', () => {
    expect(loadSetup(serializeSetup(split, undefined))).toEqual({
      screen: split,
      unreadable: undefined,
    })
  })

  it('opens with one board pane, keeping and logging damaged data', () => {
    expect(loadSetup('{"version": 1, "scre')).toEqual({
      screen: start,
      unreadable: '{"version": 1, "scre',
    })
    expect(console.error).toHaveBeenCalledOnce()
  })

  it('treats a setup from a newer build the same way', () => {
    const newer = '{"version": 99, "panes": []}'
    expect(loadSetup(newer)).toEqual({ screen: start, unreadable: newer })
    expect(console.error).toHaveBeenCalledOnce()
  })

  it('goes on keeping what an earlier save kept', () => {
    expect(loadSetup(serializeSetup(split, 'old')).unreadable).toBe('old')
  })
})

describe('setup store', () => {
  it('writes nothing until something changes', async () => {
    const { store, write } = storeOf()
    await vi.runAllTimersAsync()
    store.flush()
    expect(write).not.toHaveBeenCalled()
  })

  it('has a change at once, and tells its listeners', () => {
    const { store } = storeOf()
    const listener = vi.fn()
    const unsubscribe = store.subscribe(listener)
    store.setScreen(split)
    expect(store.getScreen()).toBe(split)
    expect(listener).toHaveBeenCalledOnce()
    unsubscribe()
    store.setScreen(start)
    expect(listener).toHaveBeenCalledOnce()
  })

  it('takes a change from the screen it has then', () => {
    const { store } = storeOf()
    store.setScreen((screen) => splitPane(screen, '1', 'row').tree)
    expect(store.getScreen()).toEqual(split)
  })

  it('ignores a change that changes nothing', async () => {
    const { store, write } = storeOf()
    const listener = vi.fn()
    store.subscribe(listener)
    store.setScreen((screen) => screen)
    await vi.runAllTimersAsync()
    expect(listener).not.toHaveBeenCalled()
    expect(write).not.toHaveBeenCalled()
  })

  it('saves a moment after a change, grouping the changes of a drag', async () => {
    const { store, write } = storeOf(split)
    for (let step = 1; step <= 10; step += 1) {
      store.setScreen((screen) => resizeSplit(screen, '2', step / 30))
      await vi.advanceTimersByTimeAsync(50)
    }
    expect(write).not.toHaveBeenCalled()
    await vi.runAllTimersAsync()
    expect(write).toHaveBeenCalledOnce()
    expect(write).toHaveBeenCalledWith(
      serializeSetup(store.getScreen(), undefined)
    )
  })

  it('saves at once on a flush, and only once', async () => {
    const { store, write } = storeOf()
    store.setScreen(split)
    store.flush()
    expect(write).toHaveBeenCalledExactlyOnceWith(
      serializeSetup(split, undefined)
    )
    store.flush()
    await vi.runAllTimersAsync()
    expect(write).toHaveBeenCalledOnce()
  })

  it('writes nothing when the screen is back as it was saved', async () => {
    const { store, write } = storeOf(split)
    store.setScreen((screen) => resizeSplit(screen, '2', 0.2))
    store.setScreen((screen) => resizeSplit(screen, '2', 0.5))
    await vi.runAllTimersAsync()
    expect(write).not.toHaveBeenCalled()
  })

  it('lets a view put what it holds back on the screen before a flush', () => {
    const { store, write } = storeOf(split)
    const unregister = store.beforeSave(() => {
      store.setScreen((screen) => resizeSplit(screen, '2', 0.9))
    })
    store.flush()
    expect(write).toHaveBeenCalledExactlyOnceWith(
      serializeSetup(resizeSplit(split, '2', 0.9), undefined)
    )
    unregister()
    store.setScreen((screen) => resizeSplit(screen, '2', 0.1))
    store.flush()
    expect(store.getScreen()).toEqual(resizeSplit(split, '2', 0.1))
  })

  it('still saves a change made after the page was left and came back', () => {
    const { store, write } = storeOf()
    store.flush()
    store.setScreen(split)
    store.flush()
    expect(write).toHaveBeenCalledOnce()
  })

  it('keeps unreadable data in every save', () => {
    const { store, write } = storeOf(start, 'damaged{')
    store.setScreen(split)
    store.flush()
    expect(write).toHaveBeenCalledExactlyOnceWith(
      serializeSetup(split, 'damaged{')
    )
  })

  it('logs a save that fails, and tries again at the next one', async () => {
    const { store, write } = storeOf()
    write.mockRejectedValueOnce(new Error('Disk full'))
    store.setScreen(split)
    store.flush()
    await vi.runAllTimersAsync()
    expect(console.error).toHaveBeenCalledOnce()
    store.flush()
    expect(write).toHaveBeenCalledTimes(2)
  })
})
