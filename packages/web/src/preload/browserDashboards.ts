import { storedProblem } from '@monorepo/web/src/dashboardSetup/parseSetup'
import type { Native } from '@monorepo/web/src/native'

// Where a project's dashboard setup is kept in localStorage
export const dashboardKey = (projectId: string) =>
  `gittasker_dashboard_${projectId}`

type DashboardStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

// The browser build's `readDashboard` and `writeDashboard`, on `storage`.
// `async`, so a blocked or full localStorage is a rejection, as is a save
// over data that can't be read, which stays as it is (`storedProblem`). Both
// finish before they return, the check and the write in one step, so a save
// while the page is being left is done. Removing always removes.
export function browserDashboards(
  storage: DashboardStorage
): Pick<Native, 'readDashboard' | 'writeDashboard'> {
  return {
    // eslint-disable-next-line @typescript-eslint/require-await
    readDashboard: async (projectId) =>
      storage.getItem(dashboardKey(projectId)),
    // eslint-disable-next-line @typescript-eslint/require-await
    writeDashboard: async (projectId, setup) => {
      const key = dashboardKey(projectId)
      if (setup === null) {
        storage.removeItem(key)
        return
      }
      const problem = storedProblem(storage.getItem(key))
      if (problem !== undefined) throw new Error(problem)
      storage.setItem(key, setup)
    },
  }
}
