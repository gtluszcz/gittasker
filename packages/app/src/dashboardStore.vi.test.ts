import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createDashboardStore } from '@monorepo/app/src/dashboardStore'
import type { DashboardStore } from '@monorepo/app/src/dashboardStore'
import { DAMAGED, NEWER } from '@monorepo/web/src/dashboardSetup/parseSetup'

const one = 'a1b2c3d4e5f6'
const two = '0123456789ab'

// A setup of a known version that reads fine
const screen = {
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
const setup = (version: 1 | 2) =>
  JSON.stringify(
    version === 1
      ? { version, screen }
      : {
          version,
          current: 'Default',
          profiles: [{ name: 'Default', screen }],
        }
  )

let root: string
let dataDir: string
let folder: string
let store: DashboardStore

const fileOf = (projectId: string) => join(folder, `${projectId}.json`)
const stored = async (projectId: string): Promise<unknown> =>
  JSON.parse(await readFile(fileOf(projectId), 'utf8'))

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'gittasker-dashboards-'))
  // Not there yet: the first write makes it
  dataDir = join(root, 'data')
  folder = join(dataDir, 'dashboards')
  store = createDashboardStore(dataDir)
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('dashboard store', () => {
  it('has nothing stored while there’s no file, and makes none', async () => {
    expect(await store.read(one)).toBeNull()
    await store.write(one, null)
    await expect(readdir(root)).resolves.toEqual([])
  })

  it('reads back what it stored, per project', async () => {
    await store.write(one, setup(1))
    await store.write(two, setup(2))
    expect(JSON.parse((await store.read(one)) ?? '')).toEqual(
      JSON.parse(setup(1))
    )
    expect(JSON.parse((await store.read(two)) ?? '')).toEqual(
      JSON.parse(setup(2))
    )
  })

  it('keeps each project’s setup in its own file, with its version on top', async () => {
    await store.write(one, setup(1))
    await store.write(two, setup(1))
    expect((await readdir(folder)).sort()).toEqual([
      `${two}.json`,
      `${one}.json`,
    ])
    expect(await stored(one)).toEqual({ version: 1, screen })
  })

  it('replaces a project’s setup, without touching another’s file', async () => {
    await store.write(one, setup(1))
    await store.write(two, setup(1))
    const other = await readFile(fileOf(two), 'utf8')
    await store.write(one, setup(2))
    expect(await stored(one)).toMatchObject({ version: 2 })
    expect(await readFile(fileOf(two), 'utf8')).toBe(other)
  })

  it('removes a project’s file, and only that one', async () => {
    await store.write(one, setup(1))
    await store.write(two, setup(1))
    await store.write(one, null)
    expect(await store.read(one)).toBeNull()
    await expect(readdir(folder)).resolves.toEqual([`${two}.json`])
  })

  it('runs in order, so concurrent writes all land and a read sees them', async () => {
    const ids = Array.from({ length: 20 }, (_, index) =>
      index.toString(16).padStart(12, '0')
    )
    const writes = ids.map((id) => store.write(id, setup(1)))
    const first = store.write(one, setup(1))
    const last = store.write(one, setup(2))
    const read = store.read(one)
    await Promise.all([...writes, first, last])
    expect(JSON.parse((await read) ?? '')).toMatchObject({ version: 2 })
    for (const id of ids) expect(await stored(id)).toMatchObject({ version: 1 })
  })

  it('leaves no temporary file behind', async () => {
    await store.write(one, setup(1))
    await expect(readdir(folder)).resolves.toEqual([`${one}.json`])
  })

  it('never touches the server’s data file', async () => {
    await mkdir(dataDir)
    await writeFile(join(dataDir, 'data.json'), '{"projects": {}}')
    await store.write(one, setup(1))
    await store.write(one, null)
    expect(await readFile(join(dataDir, 'data.json'), 'utf8')).toBe(
      '{"projects": {}}'
    )
  })

  it('tells when everything asked for has finished', async () => {
    const write = store.write(one, setup(1))
    await store.settled()
    expect(await stored(one)).toMatchObject({ version: 1 })
    await write
  })

  it('goes on after a failure', async () => {
    await expect(store.write(one, 'nope')).rejects.toThrow()
    await store.write(one, setup(1))
    expect(await stored(one)).toMatchObject({ version: 1 })
  })

  it('hands the web a file of any form: the web decides on it', async () => {
    await mkdir(folder, { recursive: true })
    await writeFile(fileOf(one), '{"version": 1, "scr')
    expect(await store.read(one)).toBe('{"version": 1, "scr')
  })
})

describe('what a save would overwrite', () => {
  const newer = '{ "version": 99,   "kept": "byte for byte" }\n'
  const onDisk = () => readFile(fileOf(one), 'utf8')
  const putOnDisk = async (text: string) => {
    await mkdir(folder, { recursive: true })
    await writeFile(fileOf(one), text)
  }

  it('saves over a known version, an older one included', async () => {
    await putOnDisk(setup(1))
    await store.write(one, setup(2))
    await store.write(one, setup(2))
    expect(await stored(one)).toMatchObject({ version: 2 })
  })

  it('refuses a save over a newer version, leaving it byte for byte', async () => {
    await putOnDisk(newer)
    await expect(store.write(one, setup(2))).rejects.toThrow(NEWER)
    expect(await onDisk()).toBe(newer)
    await expect(readdir(folder)).resolves.toEqual([`${one}.json`])
  })

  it('refuses a save over damaged data, leaving it byte for byte', async () => {
    for (const damaged of [
      '{"version": 2, "curr',
      '{"version": "2"}',
      '{"profiles": []}',
      '[]',
      '',
      '{"version": 2, "current": "Default", "profiles": [{"name": "Default"}]}',
    ]) {
      await putOnDisk(damaged)
      await expect(store.write(one, setup(2))).rejects.toThrow(DAMAGED)
      expect(await onDisk()).toBe(damaged)
    }
  })

  it('checks what’s there at each save, not what was there at the last', async () => {
    await store.write(one, setup(2))
    await putOnDisk(newer)
    await expect(store.write(one, setup(2))).rejects.toThrow(NEWER)
    expect(await onDisk()).toBe(newer)
  })

  it('checks in the queue, after the writes before it', async () => {
    await putOnDisk('{')
    const remove = store.write(one, null)
    const write = store.write(one, setup(2))
    await Promise.all([remove, write])
    expect(await stored(one)).toMatchObject({ version: 2 })
  })

  it('saves again once the file is fixed or gone', async () => {
    await putOnDisk(newer)
    await expect(store.write(one, setup(2))).rejects.toThrow()
    await putOnDisk(setup(1))
    await store.write(one, setup(2))
    expect(await stored(one)).toMatchObject({ version: 2 })
    await putOnDisk('{')
    await expect(store.write(one, setup(2))).rejects.toThrow()
    await rm(fileOf(one))
    await store.write(one, setup(2))
    expect(await stored(one)).toMatchObject({ version: 2 })
  })

  it('goes on with other projects after a refused save', async () => {
    await putOnDisk(newer)
    await expect(store.write(one, setup(2))).rejects.toThrow()
    await store.write(two, setup(2))
    expect(await store.read(one)).toBe(newer)
    await store.settled()
  })

  it('removes the file, whatever state it’s in', async () => {
    for (const text of [newer, '{"version": 2, "curr', setup(2)]) {
      await putOnDisk(text)
      await store.write(one, null)
      expect(await store.read(one)).toBeNull()
    }
  })
})

describe('what the page sends', () => {
  const badIds: unknown[] = [
    '../../evil',
    '/etc/passwd',
    '__proto__',
    'constructor',
    'A1B2C3D4E5F6',
    'a1b2c3d4e5f',
    'a1b2c3d4e5f67',
    `${one}\n`,
    `${one}/..`,
    '',
    null,
    undefined,
    12,
    {},
    [one],
  ]

  it('rejects anything but a project id, reading and writing', async () => {
    for (const id of badIds) {
      await expect(store.read(id)).rejects.toThrow('Not a project id')
      await expect(store.write(id, setup(1))).rejects.toThrow(
        'Not a project id'
      )
      await expect(store.write(id, null)).rejects.toThrow('Not a project id')
    }
    await expect(readdir(root)).resolves.toEqual([])
  })

  it('rejects anything but a JSON object, leaving the file as it was', async () => {
    await store.write(one, setup(1))
    const before = await readFile(fileOf(one), 'utf8')
    for (const bad of [
      undefined,
      5,
      {},
      '',
      'not json',
      '{"version": 1',
      '[]',
      '5',
      'null',
      '"text"',
    ]) {
      await expect(store.write(one, bad)).rejects.toThrow()
    }
    expect(await readFile(fileOf(one), 'utf8')).toBe(before)
  })

  it('rejects a setup too long to be real', async () => {
    const huge = JSON.stringify({ version: 2, padding: 'x'.repeat(1_000_000) })
    await expect(store.write(one, huge)).rejects.toThrow('Setup too long')
  })
})
