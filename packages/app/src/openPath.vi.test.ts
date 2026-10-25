import { execFileSync } from 'node:child_process'
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { checkOpenPath } from '@monorepo/app/src/openPath'
import { describeProject } from '@monorepo/server/src/projectInfo'

function git(cwd: string, ...args: string[]) {
  execFileSync(
    'git',
    ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args],
    { cwd, stdio: 'ignore' }
  )
}

// A stored project (`repo`, with a second worktree `linked`), a repo that
// isn't stored (`other`) and the data folder that stores the project
describe('checkOpenPath', () => {
  let dir: string
  let repo: string
  let linked: string
  let other: string
  let dataDir: string

  beforeAll(() => {
    dir = realpathSync(mkdtempSync(join(tmpdir(), 'gittasker-open-')))
    repo = join(dir, 'repo')
    linked = join(dir, 'linked')
    other = join(dir, 'other')
    dataDir = join(dir, 'data')

    mkdirSync(join(repo, 'src'), { recursive: true })
    git(repo, 'init', '-q')
    writeFileSync(join(repo, 'src', 'file.ts'), 'export {}\n')
    writeFileSync(join(repo, 'run.command'), 'echo hi\n')
    writeFileSync(join(repo, '.command'), 'echo hi\n')
    writeFileSync(join(repo, 'script'), 'echo hi\n')
    chmodSync(join(repo, 'script'), 0o755)
    git(repo, 'add', '.')
    git(repo, 'commit', '-q', '-m', 'Initial')
    git(repo, 'worktree', 'add', '-q', linked)

    mkdirSync(other)
    git(other, 'init', '-q')
    writeFileSync(join(other, 'secret.txt'), 'secret\n')
    symlinkSync(join(other, 'secret.txt'), join(repo, 'link.txt'))
    symlinkSync(join(repo, 'src', 'file.ts'), join(repo, 'inside.ts'))

    // A repo nested in the project's worktree is another repo
    mkdirSync(join(repo, 'nested'))
    git(join(repo, 'nested'), 'init', '-q')
    writeFileSync(join(repo, 'nested', 'file.txt'), 'nested\n')

    mkdirSync(dataDir)
    const { id } = describeProject(repo)
    writeFileSync(
      join(dataDir, 'data.json'),
      JSON.stringify({ projects: { [id]: { path: repo } } })
    )
  })

  afterAll(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  it('accepts a file in any worktree of a stored project', async () => {
    const file = join(repo, 'src', 'file.ts')
    await expect(checkOpenPath(file, dataDir)).resolves.toBe(file)
    const copy = join(linked, 'src', 'file.ts')
    await expect(checkOpenPath(copy, dataDir)).resolves.toBe(copy)
  })

  it('resolves symlinks to the real file', async () => {
    await expect(checkOpenPath(join(repo, 'inside.ts'), dataDir)).resolves.toBe(
      join(repo, 'src', 'file.ts')
    )
  })

  it('refuses paths that are not absolute strings', async () => {
    await expect(checkOpenPath('src/file.ts', dataDir)).rejects.toThrow(
      'Not an absolute path'
    )
    await expect(checkOpenPath(42, dataDir)).rejects.toThrow(
      'Not an absolute path'
    )
  })

  it('refuses missing files and folders', async () => {
    await expect(
      checkOpenPath(join(repo, 'missing.ts'), dataDir)
    ).rejects.toThrow('No such file')
    await expect(checkOpenPath(join(repo, 'src'), dataDir)).rejects.toThrow(
      'Not a regular file'
    )
  })

  it('refuses executables and files macOS would run', async () => {
    await expect(checkOpenPath(join(repo, 'script'), dataDir)).rejects.toThrow(
      'Executable'
    )
    await expect(
      checkOpenPath(join(repo, 'run.command'), dataDir)
    ).rejects.toThrow('Refused file type')
    await expect(
      checkOpenPath(join(repo, '.command'), dataDir)
    ).rejects.toThrow('Refused file type')
  })

  it('refuses files outside a stored project', async () => {
    await expect(
      checkOpenPath(join(other, 'secret.txt'), dataDir)
    ).rejects.toThrow('Not in a stored project')
    await expect(
      checkOpenPath(join(repo, 'link.txt'), dataDir)
    ).rejects.toThrow('Not in a stored project')
    await expect(
      checkOpenPath(join(repo, 'nested', 'file.txt'), dataDir)
    ).rejects.toThrow('Not in a stored project')
    await expect(
      checkOpenPath(join(dataDir, 'data.json'), dataDir)
    ).rejects.toThrow('Not in a git worktree')
  })

  it('refuses files in the git folder', async () => {
    await expect(
      checkOpenPath(join(repo, '.git', 'config'), dataDir)
    ).rejects.toThrow('Not in a git worktree')
  })

  it('refuses everything when no project is stored', async () => {
    const empty = join(dir, 'empty-data')
    await expect(
      checkOpenPath(join(repo, 'src', 'file.ts'), empty)
    ).rejects.toThrow('Not in a stored project')
  })
})
