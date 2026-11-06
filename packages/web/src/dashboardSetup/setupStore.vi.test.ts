import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { serializeSetup } from '@monorepo/web/src/dashboardSetup/parseSetup'
import { DEFAULT_PROFILE } from '@monorepo/web/src/dashboardSetup/profiles'
import type {
  Profile,
  ProjectProfiles,
} from '@monorepo/web/src/dashboardSetup/profiles'
import {
  createSetupStore,
  loadSetup,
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
const textOf = (screen: PaneScreen, unreadable?: string) =>
  serializeSetup(onlyDefault(screen), unreadable)

// A store on `screen`, with the texts it wrote, and its screen as a whole:
// what the panes of the profile on screen get
function storeOf(screen: PaneScreen = start, unreadable?: string) {
  const write = vi.fn((_text: string) => Promise.resolve())
  const setup = createSetupStore({ ...onlyDefault(screen), unreadable }, write)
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
      unreadable: undefined,
    })
    expect(console.error).not.toHaveBeenCalled()
  })

  it('opens with what’s stored', () => {
    expect(loadSetup(textOf(split))).toEqual({
      ...onlyDefault(split),
      unreadable: undefined,
    })
  })

  it('opens with one board pane, keeping and logging damaged data', () => {
    expect(loadSetup('{"version": 1, "scre')).toEqual({
      ...onlyDefault(start),
      unreadable: '{"version": 1, "scre',
    })
    expect(console.error).toHaveBeenCalledOnce()
  })

  it('treats a setup from a newer build the same way', () => {
    const newer = '{"version": 99, "panes": []}'
    expect(loadSetup(newer)).toEqual({
      ...onlyDefault(start),
      unreadable: newer,
    })
    expect(console.error).toHaveBeenCalledOnce()
  })

  it('goes on keeping what an earlier save kept', () => {
    expect(loadSetup(textOf(split, 'old')).unreadable).toBe('old')
  })

  it('opens a version 1 setup as its Default profile', () => {
    const stored = JSON.stringify({ version: 1, screen: split })
    expect(loadSetup(stored)).toEqual({
      ...onlyDefault(split),
      unreadable: undefined,
    })
    expect(console.error).not.toHaveBeenCalled()
  })

  it('keeps what a version 1 setup was keeping', () => {
    const stored = JSON.stringify({
      version: 1,
      screen: split,
      unreadable: 'old',
    })
    expect(loadSetup(stored).unreadable).toBe('old')
  })

  it('opens the others past a profile that can’t be read, logging it', () => {
    const stored = JSON.stringify({
      version: LATEST_VERSION,
      current: 'Planning',
      profiles: [
        { name: DEFAULT_PROFILE, screen: split },
        { name: 'Damaged', screen: 'torn' },
        { name: 'Planning', screen: start },
      ],
    })
    const { current, profiles } = loadSetup(stored)
    expect(current).toBe('Planning')
    expect(profiles.map(({ name }) => name)).toEqual([
      DEFAULT_PROFILE,
      'Planning',
      'Damaged',
    ])
    expect(console.error).toHaveBeenCalledOnce()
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

  it('keeps unreadable data in every save', () => {
    const { setup, store, write } = storeOf(start, 'damaged{')
    store.setScreen(split)
    setup.flush()
    expect(write).toHaveBeenCalledExactlyOnceWith(textOf(split, 'damaged{'))
  })

  it('logs a save that fails, and tries again at the next one', async () => {
    const { setup, store, write } = storeOf()
    write.mockRejectedValueOnce(new Error('Disk full'))
    store.setScreen(split)
    setup.flush()
    await vi.runAllTimersAsync()
    expect(console.error).toHaveBeenCalledOnce()
    setup.flush()
    expect(write).toHaveBeenCalledTimes(2)
  })
})

describe('profiles', () => {
  const planning = resizeSplit(split, '2', 0.2)

  // A store with Default on `split` and Planning on `planning`
  function profilesStore(...more: Profile[]) {
    const write = vi.fn((_text: string) => Promise.resolve())
    const setup = createSetupStore(
      {
        current: DEFAULT_PROFILE,
        profiles: [
          { name: DEFAULT_PROFILE, screen: split },
          { name: 'Planning', screen: planning },
          ...more,
        ],
        unreadable: undefined,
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
    expect(setup.getProfiles().profiles.at(-1)?.name).toBe('Workers')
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
    expect(setup.getProfiles().profiles.map(({ name }) => name)).toEqual([
      DEFAULT_PROFILE,
    ])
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

  it('doesn’t switch to a profile that can’t be read', () => {
    const { setup, write } = profilesStore({
      name: 'Damaged',
      stored: { name: 'Damaged', screen: 'torn' },
      problem: 'Torn',
    })
    setup.switchProfile('Damaged')
    expect(setup.getProfiles().current).toBe(DEFAULT_PROFILE)
    expect(write).not.toHaveBeenCalled()
  })

  it('keeps a profile that can’t be read as it is, until it’s removed', () => {
    const damaged = { name: 'Damaged', screen: 'torn' }
    const { setup, write } = profilesStore({
      name: 'Damaged',
      stored: damaged,
      problem: 'Torn',
    })
    const last = () => JSON.parse(write.mock.lastCall?.[0] ?? '{}') as unknown
    setup.getScreenStore().setScreen(start)
    setup.flush()
    expect(last()).toMatchObject({ profiles: [{}, {}, damaged] })
    expect(setup.getProfiles().profiles.at(-1)).toEqual({
      name: 'Damaged',
      readable: false,
    })
    setup.removeProfile('Damaged')
    expect(last()).toMatchObject({ profiles: [{}, {}] })
  })
})
