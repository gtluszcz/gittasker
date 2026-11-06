import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DAMAGED, NEWER } from '@monorepo/web/src/dashboardSetup/parseSetup'
import {
  DEFAULT_PROFILE,
  serializeSetup,
} from '@monorepo/web/src/dashboardSetup/profiles'
import type { ProjectProfiles } from '@monorepo/web/src/dashboardSetup/profiles'
import {
  createSetupStore,
  loadSetup,
  PROFILES_LOCKED,
} from '@monorepo/web/src/dashboardSetup/setupStore'
import { LATEST_VERSION } from '@monorepo/web/src/dashboardSetup/versions'
import type { PaneScreen } from '@monorepo/web/src/paneScreen'
import { resizeSplit, singlePane, splitPane } from '@monorepo/web/src/paneTree'
import { INITIAL_PANE } from '@monorepo/web/src/paneViews'

const start = singlePane(INITIAL_PANE)
const split = splitPane(start, '1', 'row').tree

// A project with only Default, showing `screen`
const onlyDefault = (screen: PaneScreen): ProjectProfiles => ({
  current: DEFAULT_PROFILE,
  profiles: [{ name: DEFAULT_PROFILE, screen }],
})

// `screen` as text, the setup of a project with only Default
const textOf = (screen: PaneScreen) => serializeSetup(onlyDefault(screen))

// A store on `screen`, with the texts it wrote, and its screen as a whole:
// what the panes of the profile on screen get
function storeOf(screen: PaneScreen = start, problem?: string) {
  const write = vi.fn((_text: string) => Promise.resolve())
  const setup = createSetupStore({ ...onlyDefault(screen), problem }, write)
  return { setup, store: setup.getScreenStore(), write }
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
    expect(loadSetup(null)).toEqual({
      ...onlyDefault(start),
      problem: undefined,
    })
    expect(console.error).not.toHaveBeenCalled()
  })

  it('opens with what’s stored', () => {
    expect(loadSetup(textOf(split))).toEqual({
      ...onlyDefault(split),
      problem: undefined,
    })
  })

  it('opens a version 1 setup as its Default profile', () => {
    const stored = JSON.stringify({ version: 1, screen: split })
    expect(loadSetup(stored)).toEqual({
      ...onlyDefault(split),
      problem: undefined,
    })
    expect(console.error).not.toHaveBeenCalled()
  })

  it('opens with Default alone on damaged data, saying why', () => {
    const { problem, ...opened } = loadSetup('{"version": 2, "curr')
    expect(opened).toEqual(onlyDefault(start))
    expect(problem).toMatch(new RegExp(`^${DAMAGED}`))
    expect(console.error).toHaveBeenCalledOnce()
  })

  it('does the same for a setup from a newer build', () => {
    expect(loadSetup('{"version": 99, "panes": []}')).toEqual({
      ...onlyDefault(start),
      problem: NEWER,
    })
    expect(console.error).toHaveBeenCalledOnce()
  })

  it('takes one bad profile for a damaged setup', () => {
    const stored = JSON.stringify({
      version: LATEST_VERSION,
      current: 'Planning',
      profiles: [
        { name: DEFAULT_PROFILE, screen: split },
        { name: 'Planning', screen: start },
        { name: 'Damaged', screen: 'torn' },
      ],
    })
    const { problem, ...opened } = loadSetup(stored)
    expect(opened).toEqual(onlyDefault(start))
    expect(problem).toMatch(new RegExp(`^${DAMAGED}`))
  })

  it('drops an `unreadable` key an earlier build left', () => {
    const stored = JSON.stringify({
      version: 1,
      screen: split,
      unreadable: 'old',
    })
    expect(loadSetup(stored)).toEqual({
      ...onlyDefault(split),
      problem: undefined,
    })
  })
})

describe('setup store', () => {
  it('writes nothing until something changes', async () => {
    const { setup, write } = storeOf()
    await vi.runAllTimersAsync()
    setup.flush()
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
    expect(write).toHaveBeenCalledWith(textOf(store.getScreen()))
  })

  it('saves at once on a flush, and only once', async () => {
    const { setup, store, write } = storeOf()
    store.setScreen(split)
    setup.flush()
    expect(write).toHaveBeenCalledExactlyOnceWith(textOf(split))
    setup.flush()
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
    const { setup, store, write } = storeOf(split)
    const unregister = store.beforeSave(() => {
      store.setScreen((screen) => resizeSplit(screen, '2', 0.9))
    })
    setup.flush()
    expect(write).toHaveBeenCalledExactlyOnceWith(
      textOf(resizeSplit(split, '2', 0.9))
    )
    unregister()
    store.setScreen((screen) => resizeSplit(screen, '2', 0.1))
    setup.flush()
    expect(store.getScreen()).toEqual(resizeSplit(split, '2', 0.1))
  })

  it('still saves a change made after the page was left and came back', () => {
    const { setup, store, write } = storeOf()
    setup.flush()
    store.setScreen(split)
    setup.flush()
    expect(write).toHaveBeenCalledOnce()
  })

  it('says why a save failed, and tries again at the next one', async () => {
    const { setup, store, write } = storeOf()
    const listener = vi.fn()
    setup.subscribe(listener)
    write.mockRejectedValueOnce(new Error('Disk full'))
    store.setScreen(split)
    setup.flush()
    await vi.runAllTimersAsync()
    expect(console.error).toHaveBeenCalledOnce()
    expect(setup.getProfiles().problem).toBe('Disk full')
    expect(listener).toHaveBeenCalledOnce()
    setup.flush()
    expect(write).toHaveBeenCalledTimes(2)
    await vi.runAllTimersAsync()
    expect(setup.getProfiles().problem).toBeUndefined()
    expect(listener).toHaveBeenCalledTimes(2)
  })
})

describe('a dashboard that isn’t being saved', () => {
  const refuse = (_text: string): Promise<void> =>
    Promise.reject(new Error(NEWER))
  const stuck = (text: string) => {
    const write = vi.fn(refuse)
    return { setup: createSetupStore(loadSetup(text), write), write }
  }
  const newer = '{"version": 99}'

  it('tells the page why from the start, and writes nothing on opening', async () => {
    const { setup, write } = stuck(newer)
    expect(setup.getProfiles().problem).toBe(NEWER)
    setup.flush()
    await vi.runAllTimersAsync()
    expect(write).not.toHaveBeenCalled()
  })

  it('goes on working in memory, trying every change', async () => {
    const { setup, write } = stuck(newer)
    setup.getScreenStore().setScreen(split)
    await vi.runAllTimersAsync()
    expect(setup.getScreenStore().getScreen()).toBe(split)
    expect(write).toHaveBeenCalledOnce()
    expect(setup.getProfiles().problem).toBe(NEWER)
    setup.getScreenStore().setScreen(start)
    await vi.runAllTimersAsync()
    expect(write).toHaveBeenCalledTimes(2)
  })

  it('tries again on leaving, without a change in between', async () => {
    const { setup, write } = stuck(newer)
    setup.getScreenStore().setScreen(split)
    await vi.runAllTimersAsync()
    setup.flush()
    expect(write).toHaveBeenCalledTimes(2)
  })

  it('ends the problem at the first save that goes through', async () => {
    const { setup, write } = stuck('{"version": 2, "curr')
    setup.getScreenStore().setScreen(split)
    await vi.runAllTimersAsync()
    expect(setup.getProfiles().problem).toBe(NEWER)
    write.mockResolvedValueOnce(undefined)
    setup.getScreenStore().setScreen(start)
    setup.getScreenStore().setScreen(split)
    await vi.runAllTimersAsync()
    expect(setup.getProfiles().problem).toBeUndefined()
    expect(write).toHaveBeenLastCalledWith(textOf(split))
  })

  it('finds out when what’s stored turns bad after opening', async () => {
    const { setup, store, write } = storeOf()
    write.mockRejectedValueOnce(new Error(NEWER))
    store.setScreen(split)
    await vi.runAllTimersAsync()
    expect(setup.getProfiles().problem).toBe(NEWER)
    expect(store.getScreen()).toBe(split)
  })

  it('leaves the profiles alone meanwhile', async () => {
    const write = vi.fn(refuse)
    const setup = createSetupStore(
      {
        current: DEFAULT_PROFILE,
        profiles: [
          { name: DEFAULT_PROFILE, screen: split },
          { name: 'Planning', screen: start },
        ],
        problem: undefined,
      },
      write
    )
    setup.getScreenStore().setScreen(start)
    await vi.runAllTimersAsync()
    write.mockClear()
    const screen = setup.getScreenStore()
    setup.switchProfile('Planning')
    setup.removeProfile('Planning')
    expect(setup.addProfile('New')).toBe(`${PROFILES_LOCKED}.`)
    expect(setup.getScreenStore()).toBe(screen)
    expect(setup.getProfiles()).toMatchObject({
      current: DEFAULT_PROFILE,
      profiles: [DEFAULT_PROFILE, 'Planning'],
    })
    expect(write).not.toHaveBeenCalled()
  })
})

describe('profiles', () => {
  const planning = resizeSplit(split, '2', 0.2)

  // A store with Default on `split` and Planning on `planning`
  function profilesStore() {
    const write = vi.fn((_text: string) => Promise.resolve())
    const setup = createSetupStore(
      {
        current: DEFAULT_PROFILE,
        profiles: [
          { name: DEFAULT_PROFILE, screen: split },
          { name: 'Planning', screen: planning },
        ],
        problem: undefined,
      },
      write
    )
    // What was last written, as it would be read back
    const stored = () => {
      const text = write.mock.lastCall?.[0]
      return text === undefined ? undefined : loadSetup(text)
    }
    const screenOf = (name: string) =>
      stored()?.profiles.find((profile) => profile.name === name)
    return { setup, write, stored, screenOf }
  }

  it('shows a profile as it was left, and saves the switch at once', () => {
    const { setup, write, stored } = profilesStore()
    setup.switchProfile('Planning')
    expect(setup.getProfiles().current).toBe('Planning')
    expect(setup.getScreenStore().getScreen()).toBe(planning)
    expect(write).toHaveBeenCalledOnce()
    expect(stored()?.current).toBe('Planning')
  })

  it('opens a new screen, and tells its listeners', () => {
    const { setup } = profilesStore()
    const listener = vi.fn()
    setup.subscribe(listener)
    const before = setup.getScreenStore()
    setup.switchProfile('Planning')
    expect(listener).toHaveBeenCalledOnce()
    expect(setup.getScreenStore()).not.toBe(before)
    expect(setup.getScreenStore().id).not.toBe(before.id)
  })

  it('changes nothing when the profile is on screen already', () => {
    const { setup, write } = profilesStore()
    const before = setup.getScreenStore()
    const listener = vi.fn()
    setup.subscribe(listener)
    setup.switchProfile(DEFAULT_PROFILE)
    expect(setup.getScreenStore()).toBe(before)
    expect(listener).not.toHaveBeenCalled()
    expect(write).not.toHaveBeenCalled()
  })

  it('doesn’t tell the list’s listeners of a change to the screen', () => {
    const { setup } = profilesStore()
    const listener = vi.fn()
    setup.subscribe(listener)
    const list = setup.getProfiles()
    setup.getScreenStore().setScreen(start)
    expect(listener).not.toHaveBeenCalled()
    expect(setup.getProfiles()).toBe(list)
  })

  it('saves a change in the current profile only', async () => {
    const { setup, screenOf } = profilesStore()
    setup.switchProfile('Planning')
    setup.getScreenStore().setScreen(start)
    await vi.runAllTimersAsync()
    expect(screenOf('Planning')).toEqual({ name: 'Planning', screen: start })
    expect(screenOf(DEFAULT_PROFILE)).toEqual({
      name: DEFAULT_PROFILE,
      screen: split,
    })
  })

  it('saves a change made right before the switch in the old profile', async () => {
    const { setup, write, screenOf } = profilesStore()
    setup.getScreenStore().setScreen(start)
    setup.switchProfile('Planning')
    expect(write).toHaveBeenCalledOnce()
    expect(screenOf(DEFAULT_PROFILE)).toEqual({
      name: DEFAULT_PROFILE,
      screen: start,
    })
    expect(screenOf('Planning')).toEqual({ name: 'Planning', screen: planning })
    await vi.runAllTimersAsync()
    expect(write).toHaveBeenCalledOnce()
  })

  it('takes what a view holds back into the old profile first', () => {
    const { setup, screenOf } = profilesStore()
    const old = setup.getScreenStore()
    const order: string[] = []
    old.beforeSave(() => {
      order.push(setup.getProfiles().current)
      old.setScreen((screen) => resizeSplit(screen, '2', 0.9))
    })
    setup.switchProfile('Planning')
    expect(order).toEqual([DEFAULT_PROFILE])
    expect(screenOf(DEFAULT_PROFILE)).toEqual({
      name: DEFAULT_PROFILE,
      screen: resizeSplit(split, '2', 0.9),
    })
    expect(setup.getScreenStore().getScreen()).toBe(planning)
  })

  it('ignores what a view of the old profile does after the switch', async () => {
    const { setup, write, screenOf } = profilesStore()
    const old = setup.getScreenStore()
    const commit = vi.fn()
    old.beforeSave(commit)
    setup.switchProfile('Planning')
    commit.mockClear()
    old.setScreen(start)
    await vi.runAllTimersAsync()
    expect(write).toHaveBeenCalledOnce()
    expect(setup.getScreenStore().getScreen()).toBe(planning)
    expect(screenOf(DEFAULT_PROFILE)).toEqual({
      name: DEFAULT_PROFILE,
      screen: split,
    })
    setup.flush()
    expect(commit).not.toHaveBeenCalled()
  })

  it('comes back to a profile with its changes', () => {
    const { setup } = profilesStore()
    setup.getScreenStore().setScreen(start)
    setup.switchProfile('Planning')
    setup.switchProfile(DEFAULT_PROFILE)
    expect(setup.getScreenStore().getScreen()).toBe(start)
  })

  it('adds a profile as a copy of the screen as it is now, and shows it', () => {
    const { setup, write, screenOf, stored } = profilesStore()
    const old = setup.getScreenStore()
    old.beforeSave(() => {
      old.setScreen((screen) => resizeSplit(screen, '2', 0.9))
    })
    const held = resizeSplit(split, '2', 0.9)
    expect(setup.addProfile('  Workers ')).toBeUndefined()
    expect(setup.getProfiles().current).toBe('Workers')
    expect(setup.getScreenStore()).not.toBe(old)
    expect(setup.getScreenStore().getScreen()).toEqual(held)
    expect(write).toHaveBeenCalledOnce()
    expect(stored()?.current).toBe('Workers')
    expect(screenOf(DEFAULT_PROFILE)).toEqual({
      name: DEFAULT_PROFILE,
      screen: held,
    })
    expect(setup.getProfiles().profiles.at(-1)).toBe('Workers')
  })

  it('says why a name isn’t accepted, and adds nothing', () => {
    const { setup, write } = profilesStore()
    expect(setup.addProfile('   ')).toBe('A profile needs a name.')
    expect(setup.addProfile('planning')).toBe(
      'There’s already a profile called “Planning”.'
    )
    expect(setup.getProfiles().profiles).toHaveLength(2)
    expect(write).not.toHaveBeenCalled()
  })

  it('removes a profile, saving it at once', () => {
    const { setup, stored } = profilesStore()
    setup.removeProfile('Planning')
    expect(setup.getProfiles().profiles).toEqual([DEFAULT_PROFILE])
    expect(stored()?.profiles).toHaveLength(1)
  })

  it('keeps the screen when another profile is removed', () => {
    const { setup } = profilesStore()
    const screen = setup.getScreenStore()
    setup.removeProfile('Planning')
    expect(setup.getScreenStore()).toBe(screen)
  })

  it('shows Default when the current profile is removed', async () => {
    const { setup, write, stored } = profilesStore()
    setup.switchProfile('Planning')
    const old = setup.getScreenStore()
    old.setScreen(start)
    setup.removeProfile('Planning')
    expect(setup.getProfiles().current).toBe(DEFAULT_PROFILE)
    expect(setup.getScreenStore().getScreen()).toBe(split)
    expect(stored()?.current).toBe(DEFAULT_PROFILE)
    expect(stored()?.profiles).toHaveLength(1)
    write.mockClear()
    old.setScreen(split)
    await vi.runAllTimersAsync()
    expect(write).not.toHaveBeenCalled()
  })

  it('never removes Default', () => {
    const { setup, write } = profilesStore()
    setup.removeProfile(DEFAULT_PROFILE)
    expect(setup.getProfiles().profiles).toHaveLength(2)
    expect(write).not.toHaveBeenCalled()
  })
})
