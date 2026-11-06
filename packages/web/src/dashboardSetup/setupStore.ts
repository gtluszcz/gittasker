import {
  keptUnreadable,
  parseSetup,
  serializeSetup,
} from '@monorepo/web/src/dashboardSetup/parseSetup'
import {
  isReadable,
  openProfiles,
  profileNameProblem,
  screenOf,
  startingProfiles,
  switchedTo,
  withoutProfile,
  withProfile,
  withScreen,
} from '@monorepo/web/src/dashboardSetup/profiles'
import type { ProjectProfiles } from '@monorepo/web/src/dashboardSetup/profiles'
import type { PaneScreen } from '@monorepo/web/src/paneScreen'
import { singlePane } from '@monorepo/web/src/paneTree'
import { INITIAL_PANE } from '@monorepo/web/src/paneViews'

// A project's dashboard setup as it was stored, ready to show: its profiles,
// and what was stored that couldn't be read at all, kept in every save from
// here on under the setup's `unreadable` key, so it's never overwritten
export type LoadedSetup = ProjectProfiles & {
  unreadable: string | undefined
}

// The project's stored text (`null`: nothing stored) as a setup to open
// with: Default with one board pane when there's nothing, or nothing
// readable, which is logged, like a profile that can't be read. Never
// fails, so a bad setup can't keep a project from opening.
export function loadSetup(text: string | null): LoadedSetup {
  if (text === null) return { ...startingProfiles(), unreadable: undefined }
  const content = parseSetup(text)
  if (content instanceof Error) {
    console.error('Couldn’t read the dashboard setup:', content.message)
    return { ...startingProfiles(), unreadable: text }
  }
  const opened = openProfiles(content)
  for (const profile of opened.profiles) {
    if (isReadable(profile)) continue
    console.error(
      `Couldn’t read the dashboard profile “${profile.name}”:`,
      profile.problem
    )
  }
  return { ...opened, unreadable: keptUnreadable(text) }
}

// The setup of the project `projectId`, from the host (`window.native`).
// If that fails the project opens with one board pane, as above.
export async function readSetup(projectId: string): Promise<LoadedSetup> {
  try {
    return loadSetup(await window.native.readDashboard(projectId))
  } catch (error) {
    console.error('Couldn’t read the dashboard setup:', error)
    return loadSetup(null)
  }
}

// How long the store waits after a change before it saves, so a divider
// being dragged doesn't write constantly. The last change is never lost:
// leaving the project or the page, or switching profile, saves at once.
const SAVE_DELAY_MS = 300

// One profile's screen, for as long as it's on screen: what the panes and
// views read and change. Switching profile retires it and opens another
// (`SetupStore`), which is how nothing of a profile can reach the next one:
// a retired one ignores every change. Components read it through
// `usePaneScreen`.
export type ScreenStore = {
  // Sets it apart from the others: the panes are keyed by it, so another
  // screen starts afresh, with nothing kept of the panes of the last one
  id: number
  getScreen: () => PaneScreen
  subscribe: (listener: () => void) => () => void
  // Changes the screen, to a new one or from the one it has then
  setScreen: (change: PaneScreen | ((screen: PaneScreen) => PaneScreen)) => void
  // Registers what's run before an immediate save or a switch, for a view
  // that holds a change back from the screen for a moment (the Graph's pan
  // and zoom): it puts that change on the screen. Returns how to unregister
  // it.
  beforeSave: (commit: () => void) => () => void
}

// What the profile switcher shows
export type ProfileList = {
  current: string
  profiles: readonly { name: string; readable: boolean }[]
}

// The current setup of the project on screen, outside React so a change is
// there at once, also for a save while the page is being left. Every change
// to the screen triggers a save of the whole setup, one document for all
// the profiles, so a switch and what came before it land together.
export type SetupStore = {
  // Tells of another profile on screen, or another list of profiles; a
  // change to a screen is its `ScreenStore`'s
  subscribe: (listener: () => void) => () => void
  getScreenStore: () => ScreenStore
  getProfiles: () => ProfileList
  // Shows the profile `name`, once what the one on screen holds back is in
  // it, and saves both at once
  switchProfile: (name: string) => void
  // Adds a profile, a copy of the screen as it is now, and shows it. Gives
  // why the name isn't accepted, for the user, or `undefined`.
  addProfile: (name: string) => string | undefined
  // Removes a profile; if it's on screen, Default takes its place
  removeProfile: (name: string) => void
  // Saves now, if anything changed since the last save
  flush: () => void
}

const listOf = ({ current, profiles }: ProjectProfiles): ProfileList => ({
  current,
  profiles: profiles.map((profile) => ({
    name: profile.name,
    readable: isReadable(profile),
  })),
})

export function createSetupStore(
  { unreadable, ...opened }: LoadedSetup,
  write: (text: string) => Promise<void>
): SetupStore {
  let setup: ProjectProfiles = opened
  // Nothing is written until something changes, so opening a project leaves
  // what's stored as it is
  let saved: string | undefined = serializeSetup(setup, unreadable)
  let timer: ReturnType<typeof setTimeout> | undefined
  let list = listOf(setup)
  let lastId = 0
  const listeners = new Set<() => void>()

  const save = () => {
    clearTimeout(timer)
    timer = undefined
    const text = serializeSetup(setup, unreadable)
    if (text === saved) return
    saved = text
    write(text).catch((error: unknown) => {
      console.error('Couldn’t save the dashboard setup:', error)
      // So the next save tries again, whatever changed
      if (saved === text) saved = undefined
    })
  }

  // The current profile's screen, with what `flush` and a switch run first
  const openScreen = () => {
    const name = setup.current
    let screen = screenOf(setup, name) ?? singlePane(INITIAL_PANE)
    const screenListeners = new Set<() => void>()
    const commits = new Set<() => void>()
    lastId += 1
    const store: ScreenStore = {
      id: lastId,
      getScreen: () => screen,
      subscribe: (listener) => {
        screenListeners.add(listener)
        return () => {
          screenListeners.delete(listener)
        }
      },
      setScreen: (change) => {
        if (shown.store !== store) return
        const next = typeof change === 'function' ? change(screen) : change
        if (next === screen) return
        screen = next
        setup = withScreen(setup, name, screen)
        for (const listener of screenListeners) listener()
        clearTimeout(timer)
        timer = setTimeout(save, SAVE_DELAY_MS)
      },
      beforeSave: (commit) => {
        commits.add(commit)
        return () => {
          commits.delete(commit)
        }
      },
    }
    return {
      name,
      store,
      commit: () => {
        for (const commit of commits) commit()
      },
    }
  }
  let shown = openScreen()

  // Applies a change to the profiles and saves it at once: it's something
  // the user just did, with nothing to group it with
  const change = (next: ProjectProfiles) => {
    if (next === setup) return
    setup = next
    list = listOf(setup)
    if (setup.current !== shown.name) shown = openScreen()
    for (const listener of listeners) listener()
    save()
  }

  return {
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    getScreenStore: () => shown.store,
    getProfiles: () => list,
    switchProfile: (name) => {
      shown.commit()
      change(switchedTo(setup, name))
    },
    addProfile: (name) => {
      const problem = profileNameProblem(name, setup.profiles)
      if (problem !== undefined) return problem
      shown.commit()
      change(withProfile(setup, name, shown.store.getScreen()))
      return undefined
    },
    removeProfile: (name) => {
      change(withoutProfile(setup, name))
    },
    flush: () => {
      shown.commit()
      save()
    },
  }
}
