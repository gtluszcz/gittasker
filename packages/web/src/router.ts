import {
  Outlet,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  notFound,
} from '@tanstack/react-router'
import { Dashboard } from '@monorepo/web/src/pages/Dashboard'
import { PageNotFound, ProjectNotFound } from '@monorepo/web/src/pages/NotFound'
import { Pending } from '@monorepo/web/src/pages/Pending'
import { Welcome } from '@monorepo/web/src/pages/Welcome'
import { getProjectStore } from '@monorepo/web/src/projectStore'
import type { ProjectStore } from '@monorepo/web/src/projectStore'

// What every route gets from the router. The store lives outside React (and
// outside the router); routes only get the existing one, so loaders, which can
// run many times, never open a connection.
export type RouterContext = { projectStore: ProjectStore }

// Pages live in `pages/`, not here: a file that exports only components keeps
// React's hot reload, and this one doesn't.
const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: Outlet,
  notFoundComponent: PageNotFound,
})

const welcomeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: Welcome,
})

const projectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/projects/$projectId',
  // Waits for the first snapshot so the dashboard never renders empty. The
  // data is only the hand-over: the page reads live state from the store.
  loader: async ({ context, params }) => {
    const project = await context.projectStore.ready
    // `notFound()` is the router's own (non-Error) signal
    // eslint-disable-next-line @typescript-eslint/only-throw-error
    if (project.id !== params.projectId) throw notFound()
    return project
  },
  pendingComponent: Pending,
  notFoundComponent: ProjectNotFound,
  component: Dashboard,
})

const routeTree = rootRoute.addChildren([welcomeRoute, projectRoute])

// Created once per page, with real paths (browser history, the default)
export const router = createRouter({
  routeTree,
  context: { projectStore: getProjectStore() },
  defaultPreload: 'intent',
})

declare module '@tanstack/react-router' {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface Register {
    router: typeof router
  }
}
