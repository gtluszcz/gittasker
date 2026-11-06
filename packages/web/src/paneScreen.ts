import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from 'react'
import type { SetupStore } from '@monorepo/web/src/dashboardSetup/setupStore'
import type { PaneNode, PaneSizes } from '@monorepo/web/src/paneTree'
import type { PaneContent } from '@monorepo/web/src/paneViews'

// The project page's screen of panes (`paneTree.ts`), each pane showing a
// view (`paneViews.ts`) with that view's state
export type PaneScreen = PaneNode<PaneContent>

export type PaneScreenState = {
  screen: PaneScreen
  setScreen: SetupStore['setScreen']
}

// The current project's dashboard setup, for everything on its page:
// `PaneScreenProvider` provides it, and every change made through
// `usePaneScreen` is saved (`dashboardSetup/setupStore.ts`). In its own
// module so React hot reload keeps working for the pages.
export const PaneScreenContext = createContext<SetupStore | undefined>(
  undefined
)

function useSetupStore(): SetupStore {
  const store = useContext(PaneScreenContext)
  if (store === undefined) {
    throw new Error('The pane screen needs a PaneScreenProvider')
  }
  return store
}

export function usePaneScreen(): PaneScreenState {
  const store = useSetupStore()
  const screen = useSyncExternalStore(store.subscribe, store.getScreen)
  return { screen, setScreen: store.setScreen }
}

// Runs `commit` before every immediate save, for a view that holds a change
// back from the screen for a moment: it puts that change on the screen, so
// leaving the page right after it loses nothing.
export function useBeforeSave(commit: () => void) {
  const store = useSetupStore()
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
