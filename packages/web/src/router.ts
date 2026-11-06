import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  notFound,
} from '@tanstack/react-router'
import { readSetup } from '@monorepo/web/src/dashboardSetup/setupStore'
import { Dashboard } from '@monorepo/web/src/pages/Dashboard'
import { PageNotFound, ProjectNotFound } from '@monorepo/web/src/pages/NotFound'
import { Pending } from '@monorepo/web/src/pages/Pending'
import { ProjectError } from '@monorepo/web/src/pages/ProjectError'
import { Root } from '@monorepo/web/src/pages/Root'
import { Welcome } from '@monorepo/web/src/pages/Welcome'
import {
  ProjectStoreError,
  projectStores,
} from '@monorepo/web/src/projectStore'
import type { ProjectStores } from '@monorepo/web/src/projectStore'
import { projectsQuery, queryClient } from '@monorepo/web/src/projectsQuery'
import type { QueryClient } from '@tanstack/react-query'

// What every route gets from the router. The stores live outside React (and
// outside the router) in one registry; `get` returns an id's existing store,
// so loaders, which can run many times, open one connection per project.
// REST data (the stored projects) goes through TanStack Query's client.
export type RouterContext = {
  projectStores: ProjectStores
  queryClient: QueryClient
}

// Pages live in `pages/`, not here: a file that exports only components keeps
// React's hot reload, and this one doesn't. `Root` holds the theme and
// shows its picker over every page.
const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: Root,
  notFoundComponent: PageNotFound,
})

const welcomeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  // Starts loading the list (also on a hover preload, which is safe: it's
  // REST only) without waiting, so the page shows its own loading and error
  // states. `useQuery(projectsQuery)` in the page picks up the same fetch,
  // and shows its error, so it's ignored here. `staleTime: 'static'` is what
  // the deprecated `ensureQueryData` did: fetch only if there's no data yet
  // (the page's `useQuery` refreshes stale data itself).
  loader: ({ context }) => {
    context.queryClient
      .query({ ...projectsQuery, staleTime: 'static' })
      .catch(() => undefined)
  },
  component: Welcome,
})

const projectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/projects/$projectId',
  // Connects (once per project) and waits for the first snapshot, so the
  // dashboard never renders empty. It returns the store, and the page reads
  // live state from it, with the project's dashboard setup, read after the
  // server has said the project exists.
  loader: async ({ context, params }) => {
    const store = context.projectStores.get(params.projectId)
    try {
      await store.ready
    } catch (error) {
      if (error instanceof ProjectStoreError && error.isNotFound) {
        // `notFound()` is the router's own (non-Error) signal
        // eslint-disable-next-line @typescript-eslint/only-throw-error
        throw notFound()
      }
      throw error
    }
    const setup = await readSetup(params.projectId)
    return { store, projectId: params.projectId, setup }
  },
  // Leaving a project closes its socket, so the server stops watching it.
  // The router runs these hooks per route, not per match: going from one
  // project to another is `onStay` (with the new params), not `onLeave` +
  // `onEnter`. So entering or staying keeps only the shown project's store,
  // and leaving keeps none. That also closes a store whose navigation was
  // cancelled after its loader had connected (it was never entered, so it
  // never gets an `onLeave` of its own).
  onEnter: ({ context, params }) => {
    context.projectStores.releaseAllExcept(params.projectId)
  },
  onStay: ({ context, params }) => {
    context.projectStores.releaseAllExcept(params.projectId)
  },
  onLeave: ({ context }) => {
    context.projectStores.releaseAll()
  },
  // A preload (hovering a link) would connect without ever entering the
  // route, so `onLeave` would never close the socket.
  preload: false,
  // No cached loader data once the route is left: it holds the released
  // (closed) store, which coming back must not show.
  gcTime: 0,
  pendingComponent: Pending,
  notFoundComponent: ProjectNotFound,
  errorComponent: ProjectError,
  component: Dashboard,
})

const routeTree = rootRoute.addChildren([welcomeRoute, projectRoute])

// Created once per page, with real paths (browser history, the default)
export const router = createRouter({
  routeTree,
  context: { projectStores, queryClient },
  defaultPreload: 'intent',
})

// Chrome keeps a page in the back/forward cache with its sockets open, so
// a full-page navigation away (typing a URL, a reload is fine) wouldn't
// stop the server's watcher. Close them when the page is hidden, and when
// it's restored from that cache, rerun the loaders to connect again.
addEventListener('pagehide', () => {
  projectStores.releaseAll()
})
addEventListener('pageshow', (event) => {
  if (event.persisted) void router.invalidate()
})

declare module '@tanstack/react-router' {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface Register {
    router: typeof router
  }
}
