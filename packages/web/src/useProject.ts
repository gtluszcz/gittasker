import { useSyncExternalStore } from 'react'
import { rootRouteId, useRouteContext } from '@tanstack/react-router'
import type { ProjectState } from '@monorepo/web/src/projectStore'

// The live project state, from the store in the router's context. The
// connection lives in the store, outside React, so mounting and unmounting
// never opens or closes it.
export function useProject(): ProjectState {
  const { projectStore } = useRouteContext({ from: rootRouteId })
  return useSyncExternalStore(projectStore.subscribe, projectStore.getState)
}
