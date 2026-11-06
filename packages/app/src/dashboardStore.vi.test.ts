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
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDashboardStore } from '@monorepo/app/src/dashboardStore'
import type { DashboardStore } from '@monorepo/app/src/dashboardStore'

const one = 'a1b2c3d4e5f6'
const two = '0123456789ab'
const setup = (version: number) => JSON.stringify({ version, screen: {} })

let root: string
let dataDir: string
let file: string
let store: DashboardStore

const stored = async (): Promise<unknown> =>
  JSON.parse(await readFile(file, 'utf8'))

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'gittasker-dashboards-'))
  // Not there yet: the first write makes it
  dataDir = join(root, 'data')
  file = join(dataDir, 'dashboards.json')
  store = createDashboardStore(dataDir)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(async () => {
  vi.restoreAllMocks()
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
    expect(await store.read(one)).toBe(setup(1))
    expect(await store.read(two)).toBe(setup(2))
  })

  it('keeps the setups as JSON in one file, each with its version', async () => {
    await store.write(one, setup(1))
    expect(await stored()).toEqual({
      projects: { [one]: { version: 1, screen: {} } },
    })
  })

  it('replaces a project’s setup, leaving the others alone', async () => {
    await store.write(one, setup(1))
    await store.write(two, setup(1))
    await store.write(one, setup(2))
    expect(await store.read(one)).toBe(setup(2))
    expect(await store.read(two)).toBe(setup(1))
  })

  it('removes a project’s setup', async () => {
    await store.write(one, setup(1))
    await store.write(two, setup(1))
    await store.write(one, null)
    expect(await store.read(one)).toBeNull()
    expect(await store.read(two)).toBe(setup(1))
  })

  it('runs in order, so concurrent writes all land and a read sees them', async () => {
    const ids = Array.from({ length: 20 }, (_, index) =>
      index.toString(16).padStart(12, '0')
    )
    const writes = ids.map((id) => store.write(id, setup(1)))
    const last = store.write(one, setup(1))
    const lastAgain = store.write(one, setup(2))
    const read = store.read(one)
    await Promise.all([...writes, last, lastAgain])
    expect(await read).toBe(setup(2))
    for (const id of ids) expect(await store.read(id)).toBe(setup(1))
  })

  it('leaves no temporary file behind', async () => {
    await store.write(one, setup(1))
    await expect(readdir(dataDir)).resolves.toEqual(['dashboards.json'])
  })

  it('reads the file every time, so another app’s changes are kept', async () => {
    await store.write(one, setup(1))
    const other = createDashboardStore(dataDir)
    await other.write(two, setup(1))
    await store.write(one, setup(2))
    expect(await other.read(two)).toBe(setup(1))
    expect(await other.read(one)).toBe(setup(2))
  })

  it('keeps other top-level keys', async () => {
    await mkdir(dataDir)
    await writeFile(file, '{"projects": {}, "later": 1}')
    await store.write(one, setup(1))
    expect(await stored()).toMatchObject({ later: 1 })
  })

  it('never touches the server’s data file', async () => {
    await mkdir(dataDir)
    await writeFile(join(dataDir, 'data.json'), '{"projects": {}}')
    await store.write(one, setup(1))
    expect(await readFile(join(dataDir, 'data.json'), 'utf8')).toBe(
      '{"projects": {}}'
    )
  })

  it('tells when everything asked for has finished', async () => {
    const write = store.write(one, setup(1))
    await store.settled()
    expect(await stored()).toMatchObject({ projects: { [one]: {} } })
    await write
  })

  it('goes on after a failure', async () => {
    await expect(store.write(one, 'nope')).rejects.toThrow()
    await store.write(one, setup(1))
    expect(await store.read(one)).toBe(setup(1))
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
    const before = await readFile(file, 'utf8')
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
    expect(await readFile(file, 'utf8')).toBe(before)
  })

  it('rejects a setup too long to be real', async () => {
    const huge = JSON.stringify({ version: 1, padding: 'x'.repeat(1_000_000) })
    await expect(store.write(one, huge)).rejects.toThrow('Setup too long')
  })

  it('can’t change the prototype of what it reads', async () => {
    await store.write(one, '{"__proto__": {"polluted": true}}')
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined()
    expect(await store.read(one)).toBe('{"__proto__":{"polluted":true}}')
  })
})

describe('a file that can’t be read', () => {
  const damaged = async (text: string) => {
    await mkdir(dataDir)
    await writeFile(file, text)
  }
  const backups = async () =>
    (await readdir(dataDir)).filter((name) => name !== 'dashboards.json')

  for (const [problem, text] of [
    ['isn’t JSON', '{"projects": {"a'],
    ['isn’t an object', '[1, 2]'],
    ['has no projects', '{"version": 7}'],
    ['has projects of another form', '{"projects": []}'],
  ] as const) {
    it(`reads as nothing and stays in place when it ${problem}`, async () => {
      await damaged(text)
      expect(await store.read(one)).toBeNull()
      expect(await readFile(file, 'utf8')).toBe(text)
      expect(console.error).toHaveBeenCalled()
    })

    it(`is moved aside, not overwritten, by a write when it ${problem}`, async () => {
      await damaged(text)
      await store.write(one, setup(1))
      expect(await store.read(one)).toBe(setup(1))
      const [backup, ...others] = await backups()
      expect(others).toEqual([])
      expect(backup).toMatch(/^dashboards\.unreadable-\d+\.json$/)
      expect(await readFile(join(dataDir, backup ?? ''), 'utf8')).toBe(text)
      expect(console.error).toHaveBeenCalled()
    })
  }

  it('stays in place when a setup is removed', async () => {
    await damaged('{')
    await store.write(one, null)
    expect(await readFile(file, 'utf8')).toBe('{')
    expect(await backups()).toEqual([])
  })

  it('hands the web an entry of any form: the web decides on it', async () => {
    await damaged(`{"projects": {"${one}": 5}}`)
    expect(await store.read(one)).toBe('5')
  })
})
