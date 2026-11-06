import { beforeEach, describe, expect, it } from 'vitest'
import { DAMAGED, NEWER } from '@monorepo/web/src/dashboardSetup/parseSetup'
import {
  browserDashboards,
  dashboardKey,
} from '@monorepo/web/src/preload/browserDashboards'

const one = 'a1b2c3d4e5f6'
const two = '0123456789ab'

// A setup of a known version that reads fine
const board = {
  kind: 'pane',
  id: '1',
  pane: {
    view: 'board',
    state: {
      grouping: { columns: 'status', sections: null },
      layout: 'horizontal',
      subtitle: [],
      filters: [],
      closedColumns: [],
    },
  },
}
const v1 = JSON.stringify({ version: 1, screen: board })
const v2 = (current = 'Default') =>
  JSON.stringify({
    version: 2,
    current,
    profiles: [
      { name: 'Default', screen: board },
      { name: 'Planning', screen: board },
    ],
  })
const newer = '{ "version": 99,   "kept": "byte for byte" }'

let items: Map<string, string>
let dashboards: ReturnType<typeof browserDashboards>

beforeEach(() => {
  items = new Map()
  dashboards = browserDashboards({
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, value)
    },
    removeItem: (key) => {
      items.delete(key)
    },
  })
})

describe('browser dashboards', () => {
  it('has nothing stored at first', async () => {
    expect(await dashboards.readDashboard(one)).toBeNull()
  })

  it('reads back what it stored, per project', async () => {
    await dashboards.writeDashboard(one, v2())
    await dashboards.writeDashboard(two, v1)
    expect(await dashboards.readDashboard(one)).toBe(v2())
    expect(await dashboards.readDashboard(two)).toBe(v1)
  })

  it('saves over a known version, an older one included', async () => {
    items.set(dashboardKey(one), v1)
    await dashboards.writeDashboard(one, v2())
    await dashboards.writeDashboard(one, v2('Planning'))
    expect(items.get(dashboardKey(one))).toBe(v2('Planning'))
  })

  it('refuses a save over a newer version, changing nothing', async () => {
    items.set(dashboardKey(one), newer)
    await expect(dashboards.writeDashboard(one, v2())).rejects.toThrow(NEWER)
    expect(items.get(dashboardKey(one))).toBe(newer)
  })

  it('refuses a save over damaged data, changing nothing', async () => {
    for (const damaged of [
      '{"version": 2, "curr',
      '{"version": "2"}',
      '{"profiles": []}',
      '[]',
      '',
      '{"version": 2, "current": "Default", "profiles": [{"name": "Default"}]}',
    ]) {
      items.set(dashboardKey(one), damaged)
      await expect(dashboards.writeDashboard(one, v2())).rejects.toThrow(
        DAMAGED
      )
      expect(items.get(dashboardKey(one))).toBe(damaged)
    }
  })

  it('checks what’s there at each save, not what was there at the last', async () => {
    await dashboards.writeDashboard(one, v2())
    items.set(dashboardKey(one), newer)
    await expect(dashboards.writeDashboard(one, v2())).rejects.toThrow(NEWER)
  })

  it('saves again once the data is fixed or gone', async () => {
    items.set(dashboardKey(one), newer)
    await expect(dashboards.writeDashboard(one, v2())).rejects.toThrow()
    items.set(dashboardKey(one), v1)
    await dashboards.writeDashboard(one, v2())
    expect(items.get(dashboardKey(one))).toBe(v2())
    items.set(dashboardKey(one), '{')
    await expect(dashboards.writeDashboard(one, v2())).rejects.toThrow()
    items.delete(dashboardKey(one))
    await dashboards.writeDashboard(one, v2())
    expect(items.get(dashboardKey(one))).toBe(v2())
  })

  it('checks and writes in one step, before anything else can run', () => {
    items.set(dashboardKey(one), v1)
    void dashboards.writeDashboard(one, v2())
    expect(items.get(dashboardKey(one))).toBe(v2())
  })

  it('removes a setup, whatever state it’s in', async () => {
    for (const stored of [v2(), newer, '{"version": 2, "curr']) {
      items.set(dashboardKey(one), stored)
      await dashboards.writeDashboard(one, null)
      expect(items.has(dashboardKey(one))).toBe(false)
    }
  })
})
