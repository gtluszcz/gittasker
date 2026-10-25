import { describe, expect, it } from 'vitest'
import { githubUrl } from '@monorepo/server/src/githubUrl'

const repoUrl = 'https://github.com/gtluszcz/gittasker'

describe('githubUrl', () => {
  it.each([
    'git@github.com:gtluszcz/gittasker.git',
    'git@github.com:gtluszcz/gittasker',
    'github.com:gtluszcz/gittasker.git',
    'https://github.com/gtluszcz/gittasker',
    'https://github.com/gtluszcz/gittasker.git',
    'https://github.com/gtluszcz/gittasker/',
    'http://github.com/gtluszcz/gittasker.git',
    'https://user@github.com/gtluszcz/gittasker.git',
    'https://user:token@github.com/gtluszcz/gittasker.git',
    'ssh://git@github.com/gtluszcz/gittasker.git',
    'ssh://git@github.com:22/gtluszcz/gittasker.git',
    'git://github.com/gtluszcz/gittasker.git',
    'HTTPS://GitHub.com/gtluszcz/gittasker.git',
    '  git@github.com:gtluszcz/gittasker.git\n',
  ])('converts %j', (remote) => {
    expect(githubUrl(remote)).toBe(repoUrl)
  })

  it('keeps dots, dashes and underscores in names', () => {
    expect(githubUrl('git@github.com:my-org_1/my.repo-name_2.git')).toBe(
      'https://github.com/my-org_1/my.repo-name_2'
    )
    expect(githubUrl('https://github.com/owner/repo.js')).toBe(
      'https://github.com/owner/repo.js'
    )
  })

  it.each([
    '',
    'git@gitlab.com:gtluszcz/gittasker.git',
    'https://gitlab.com/gtluszcz/gittasker.git',
    'https://github.com.evil.example/gtluszcz/gittasker.git',
    'https://notgithub.com/gtluszcz/gittasker.git',
    'https://github.com/gtluszcz',
    'https://github.com/gtluszcz/gittasker/tree/main',
    'file:///Users/me/repos/gittasker',
    '/Users/me/repos/gittasker',
    '../gittasker',
  ])('returns null for %j', (remote) => {
    expect(githubUrl(remote)).toBeNull()
  })
})
