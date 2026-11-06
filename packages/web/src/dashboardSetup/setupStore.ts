import {
  keptUnreadable,
  parseSetup,
  serializeSetup,
} from '@monorepo/web/src/dashboardSetup/parseSetup'
import { restoreScreen } from '@monorepo/web/src/dashboardSetup/restoreScreen'
import type { PaneScreen } from '@monorepo/web/src/paneScreen'
import { singlePane } from '@monorepo/web/src/paneTree'
import { INITIAL_PANE } from '@monorepo/web/src/paneViews'

// A project's dashboard setup as it was stored, ready to show
export type LoadedSetup = {
  screen: PaneScreen
  // What was stored that couldn't be read: kept in every save from here on,
  // under the setup's `unreadable` key, so it's never overwritten
  unreadable: string | undefined
}

// The project's stored text (`null`: nothing stored) as a setup to open
// with: one board pane when there's nothing, or nothing readable, which is
// logged. Never fails, so a bad setup can't keep a project from opening.
export function loadSetup(text: string | null): LoadedSetup {
  if (text === null) {
    return { screen: singlePane(INITIAL_PANE), unreadable: undefined }
  }
  const content = parseSetup(text)
  if (content instanceof Error) {
    console.error('Couldn’t read the dashboard setup:', content.message)
    return { screen: singlePane(INITIAL_PANE), unreadable: text }
  }
  return {
    screen: restoreScreen(content.screen),
    unreadable: keptUnreadable(text),
  }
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
// leaving the project or the page saves at once (`flush`).
const SAVE_DELAY_MS = 300

// The current setup of the project on screen, outside React so a change is
// there at once, also for a save while the page is being left. Every change
// triggers a save. Components read it through `usePaneScreen`.
export type SetupStore = {
  getScreen: () => PaneScreen
  subscribe: (listener: () => void) => () => void
  // Changes the screen, to a new one or from the one it has then
  setScreen: (change: PaneScreen | ((screen: PaneScreen) => PaneScreen)) => void
  // Registers what `flush` runs first, for a view that holds a change back
  // from the screen for a moment (the Graph's pan and zoom): it puts that
  // change on the screen. Returns how to unregister it.
  beforeSave: (commit: () => void) => () => void
  // Saves now, if anything changed since the last save
  flush: () => void
}

export function createSetupStore(
  { screen: initial, unreadable }: LoadedSetup,
  write: (text: string) => Promise<void>
): SetupStore {
  let screen = initial
  // Nothing is written until something changes, so opening a project leaves
  // what's stored as it is
  let saved: string | undefined = serializeSetup(initial, unreadable)
  let timer: ReturnType<typeof setTimeout> | undefined
  const listeners = new Set<() => void>()
  const commits = new Set<() => void>()

  const save = () => {
    clearTimeout(timer)
    timer = undefined
    const text = serializeSetup(screen, unreadable)
    if (text === saved) return
    saved = text
    write(text).catch((error: unknown) => {
      console.error('Couldn’t save the dashboard setup:', error)
      // So the next save tries again, whatever changed
      if (saved === text) saved = undefined
    })
  }

  return {
    getScreen: () => screen,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    setScreen: (change) => {
      const next = typeof change === 'function' ? change(screen) : change
      if (next === screen) return
      screen = next
      for (const listener of listeners) listener()
      clearTimeout(timer)
      timer = setTimeout(save, SAVE_DELAY_MS)
    },
    beforeSave: (commit) => {
      commits.add(commit)
      return () => {
        commits.delete(commit)
      }
    },
    flush: () => {
      for (const commit of commits) commit()
      save()
    },
  }
}
