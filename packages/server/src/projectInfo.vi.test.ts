import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { describeProject, isProjectId } from '@monorepo/server/src/projectInfo'

describe('isProjectId', () => {
  it('takes a real project’s id', () => {
    const repo = mkdtempSync(join(tmpdir(), 'gittasker-project-'))
    try {
      execFileSync('git', ['init', '-q'], { cwd: repo })
      expect(isProjectId(describeProject(repo).id)).toBe(true)
    } finally {
      rmSync(repo, { recursive: true, force: true })
    }
  })

  it('takes nothing else', () => {
    for (const value of [
      '',
      'a1b2c3d4e5f',
      'a1b2c3d4e5f67',
      'A1B2C3D4E5F6',
      'a1b2c3d4e5fg',
      'a1b2c3d4e5f6\n',
      '../a1b2c3d4e5',
      '__proto__',
      undefined,
      null,
      123456789012,
      ['a1b2c3d4e5f6'],
    ]) {
      expect(isProjectId(value)).toBe(false)
    }
  })
})
