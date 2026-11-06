import { useLayoutEffect, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { PaneScreen } from '@monorepo/web/src/components/PaneScreen'
import { createSetupStore } from '@monorepo/web/src/dashboardSetup/setupStore'
import type { LoadedSetup } from '@monorepo/web/src/dashboardSetup/setupStore'
import {
  PaneScreenContext,
  SetupStoreContext,
  useSetupStore,
} from '@monorepo/web/src/paneScreen'

// Holds a project's dashboard setup for its page: every change made through
// `usePaneScreen` saves it (`createSetupStore`), a moment later or, leaving
// the project or the page, at once. Mounted once per project (keyed by its
// id), starting from `setup`.
export function PaneScreenProvider({
  projectId,
  setup,
  children,
}: {
  projectId: string
  setup: LoadedSetup
  children: ReactNode
}) {
  const [store] = useState(() =>
    createSetupStore(setup, (text) =>
      window.native.writeDashboard(projectId, text)
    )
  )
  // A layout effect: leaving the project, its cleanup runs before those of
  // the views under it, so a view still has what it holds back
  // (`useBeforeSave`)
  useLayoutEffect(() => {
    const flush = () => {
      store.flush()
    }
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [store])
  return <SetupStoreContext value={store}>{children}</SetupStoreContext>
}

// The current profile's screen of panes. Another profile is a whole new
// screen, unlike a split: keyed by its `ScreenStore`, so nothing of the
// last one's panes survives (open menus, a task dialog, a view's own state
// and timers), the same as opening the project.
export function ProfilePaneScreen() {
  const store = useSetupStore()
  const screen = useSyncExternalStore(store.subscribe, store.getScreenStore)
  return (
    <PaneScreenContext key={screen.id} value={screen}>
      <PaneScreen />
    </PaneScreenContext>
  )
}
