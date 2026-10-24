import { useSyncExternalStore } from 'react'
import { getProjectStore } from '@monorepo/web/src/projectStore'
import type { ProjectState } from '@monorepo/web/src/projectStore'

// The live project state. The connection lives in the store, outside React,
// so mounting and unmounting never opens or closes it.
export function useProject(): ProjectState {
  const store = getProjectStore()
  return useSyncExternalStore(store.subscribe, store.getState)
}
