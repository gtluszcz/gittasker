import { useLayoutEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { createSetupStore } from '@monorepo/web/src/dashboardSetup/setupStore'
import type { LoadedSetup } from '@monorepo/web/src/dashboardSetup/setupStore'
import { PaneScreenContext } from '@monorepo/web/src/paneScreen'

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
  return <PaneScreenContext value={store}>{children}</PaneScreenContext>
}
