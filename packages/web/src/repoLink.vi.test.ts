import { describe, expect, it } from 'vitest'
import { resolveRepoLink } from '@monorepo/web/src/repoLink'

const root = '/work/repo'

describe('resolveRepoLink', () => {
  it('resolves a repo-relative path against the root', () => {
    expect(resolveRepoLink(root, 'packages/web/src/native.ts')).toBe(
      '/work/repo/packages/web/src/native.ts'
    )
    expect(resolveRepoLink(root, 'AGENTS.md')).toBe('/work/repo/AGENTS.md')
    expect(resolveRepoLink('/work/repo/', 'a.md')).toBe('/work/repo/a.md')
  })

  it('drops the fragment and the query', () => {
    expect(resolveRepoLink(root, 'src/file.ts#L10')).toBe(
      '/work/repo/src/file.ts'
    )
    expect(resolveRepoLink(root, 'src/file.ts?plain=1#L3')).toBe(
      '/work/repo/src/file.ts'
    )
  })

  it('normalizes `.`, `..` and repeated slashes inside the root', () => {
    expect(resolveRepoLink(root, './a/./b.md')).toBe('/work/repo/a/b.md')
    expect(resolveRepoLink(root, 'a/../b.md')).toBe('/work/repo/b.md')
    expect(resolveRepoLink(root, 'a//b.md')).toBe('/work/repo/a/b.md')
  })

  it('decodes percent-escapes', () => {
    expect(resolveRepoLink(root, 'docs/a%20b.md')).toBe(
      '/work/repo/docs/a b.md'
    )
  })

  it('refuses paths that leave the root or name it', () => {
    expect(resolveRepoLink(root, '../other/file.ts')).toBeNull()
    expect(resolveRepoLink(root, 'a/../../file.ts')).toBeNull()
    expect(resolveRepoLink(root, '%2e%2e/file.ts')).toBeNull()
    expect(resolveRepoLink(root, '..')).toBeNull()
    expect(resolveRepoLink(root, '.')).toBeNull()
    expect(resolveRepoLink(root, './')).toBeNull()
    expect(resolveRepoLink(root, 'a/..')).toBeNull()
  })

  it('refuses links that are not repo-relative paths', () => {
    expect(resolveRepoLink(root, '')).toBeNull()
    expect(resolveRepoLink(root, '#heading')).toBeNull()
    expect(resolveRepoLink(root, '?query')).toBeNull()
    expect(resolveRepoLink(root, '/etc/hosts')).toBeNull()
    expect(resolveRepoLink(root, '//host/share')).toBeNull()
    expect(resolveRepoLink(root, 'https://example.com/a.md')).toBeNull()
    expect(resolveRepoLink(root, 'mailto:a@example.com')).toBeNull()
    expect(resolveRepoLink(root, 'file:///etc/hosts')).toBeNull()
    expect(resolveRepoLink(root, 'javascript:alert(1)')).toBeNull()
    expect(resolveRepoLink(root, 'C:/Windows')).toBeNull()
  })

  it('refuses backslashes, NULs and malformed escapes', () => {
    expect(resolveRepoLink(root, 'a\\b.md')).toBeNull()
    expect(resolveRepoLink(root, 'a%5C..%5C..%5Cb.md')).toBeNull()
    expect(resolveRepoLink(root, 'a%00.md')).toBeNull()
    expect(resolveRepoLink(root, 'a%zz.md')).toBeNull()
  })
})
