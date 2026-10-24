import { useSyncExternalStore } from 'react'
import { useLoaderData } from '@tanstack/react-router'
import type { ProjectState } from '@monorepo/web/src/projectStore'

// The live state of the shown project, from the store its route's loader
// returned. The connection lives in the store, outside React, so mounting
// and unmounting never opens or closes it. Only for `/projects/$projectId`.
export function useProject(): ProjectState {
  const { store } = useLoaderData({ from: '/projects/$projectId' })
  return useSyncExternalStore(store.subscribe, store.getState)
}
