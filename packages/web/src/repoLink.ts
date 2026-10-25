// A link to a file in the repo, such as `packages/web/src/native.ts`, in a
// task body. `resolveRepoLink` turns it into the file's absolute path in
// the worktree the task's copy came from, for `window.native.openPath`.

// `scheme:` at the start of a URL (`https:`, `mailto:`, `file:`, `C:`)
const schemePattern = /^[a-z][a-z0-9+.-]*:/i

// The absolute path that `href` names inside `base` (a worktree's absolute
// root), or `null` if `href` isn't a repo-relative path: empty, absolute
// (`/…`, `//host/…`), a URL with a scheme, only a `#fragment` or `?query`,
// or a path that leaves `base` (`../…`) or names `base` itself. The
// `#fragment` and `?query` of a path are dropped (`file.ts#L10` is
// `file.ts`), and percent-escapes are decoded (`a%20b.md` is `a b.md`).
export function resolveRepoLink(base: string, href: string): string | null {
  if (href === '' || schemePattern.test(href)) return null
  if (href.startsWith('/') || href.startsWith('#') || href.startsWith('?')) {
    return null
  }
  const path = href.replace(/[?#].*$/s, '')
  let decoded: string
  try {
    decoded = decodeURIComponent(path)
  } catch {
    // A malformed escape such as `%zz`
    return null
  }
  // A backslash or NUL could act as a separator or end the path somewhere
  // along the way; repo paths have neither
  if (/[\\\0]/.test(decoded)) return null

  const segments: string[] = []
  for (const segment of decoded.split('/')) {
    if (segment === '' || segment === '.') continue
    if (segment === '..') {
      // Leaves `base`
      if (segments.pop() === undefined) return null
      continue
    }
    segments.push(segment)
  }
  if (segments.length === 0) return null
  return `${base.replace(/\/+$/, '')}/${segments.join('/')}`
}
