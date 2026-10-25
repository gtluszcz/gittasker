import { useSyncExternalStore } from 'react'
import { useLoaderData } from '@tanstack/react-router'
import type { ProjectState } from '@monorepo/web/src/projectStore'

// The live state of the shown project, from the store its route's loader
// returned. The connection lives in the store, outside React, so mounting
// and unmounting never opens or closes it. Only for `/projects/$projectId`.
export function useProject(): ProjectState {
  return useProjectSelector(identity)
}

// A value derived from the shown project's live state, e.g. with a selector
// from `projectSelectors.ts`. `selector` must return the same reference
// while the state it reads is unchanged (memoize it), or React re-renders
// forever.
export function useProjectSelector<T>(selector: (state: ProjectState) => T): T {
  const { store } = useLoaderData({ from: '/projects/$projectId' })
  return useSyncExternalStore(store.subscribe, () => selector(store.getState()))
}

function identity(state: ProjectState): ProjectState {
  return state
}
