import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from 'react'
import type {
  ScreenStore,
  SetupStore,
} from '@monorepo/web/src/dashboardSetup/setupStore'
import type { PaneNode, PaneSizes } from '@monorepo/web/src/paneTree'
import type { PaneContent } from '@monorepo/web/src/paneViews'

// The project page's screen of panes (`paneTree.ts`), each pane showing a
// view (`paneViews.ts`) with that view's state
export type PaneScreen = PaneNode<PaneContent>

export type PaneScreenState = {
  screen: PaneScreen
  setScreen: ScreenStore['setScreen']
}

// The current project's dashboard setup, for everything on its page:
// `PaneScreenProvider` provides it. In its own module so React hot reload
// keeps working for the pages.
export const SetupStoreContext = createContext<SetupStore | undefined>(
  undefined
)

export function useSetupStore(): SetupStore {
  const store = useContext(SetupStoreContext)
  if (store === undefined) {
    throw new Error('The pane screen needs a PaneScreenProvider')
  }
  return store
}

// The profile on screen, for its panes: every change made through
// `usePaneScreen` is saved in that profile (`dashboardSetup/setupStore.ts`)
export const PaneScreenContext = createContext<ScreenStore | undefined>(
  undefined
)

function useScreenStore(): ScreenStore {
  const store = useContext(PaneScreenContext)
  if (store === undefined) {
    throw new Error('The panes need the screen of a profile')
  }
  return store
}

export function usePaneScreen(): PaneScreenState {
  const store = useScreenStore()
  const screen = useSyncExternalStore(store.subscribe, store.getScreen)
  return { screen, setScreen: store.setScreen }
}

// Runs `commit` before every immediate save and before the profile changes,
// for a view that holds a change back from the screen for a moment: it puts
// that change on the screen, so leaving the page or the profile right after
// it loses nothing.
export function useBeforeSave(commit: () => void) {
  const store = useScreenStore()
  const latest = useRef(commit)
  useLayoutEffect(() => {
    latest.current = commit
  })
  useLayoutEffect(
    () =>
      store.beforeSave(() => {
        latest.current()
      }),
    [store]
  )
}

// Where a pane's view puts its controls (`PaneToolbar`): their own row,
// under the pane's header. `null` until the row has rendered.
export const PaneToolbarSlotContext = createContext<HTMLElement | null>(null)

// A pane's minimum size (while the screen has room: `layoutPanes`), and
// the line between panes, which is the divider (its grip is wider than
// the line, `Divider`). A board column is 16rem wide, so the minimum width
// fits one with the board's padding.
export const PANE_SIZES: PaneSizes = {
  minWidth: 288,
  minHeight: 160,
  divider: 1,
}
