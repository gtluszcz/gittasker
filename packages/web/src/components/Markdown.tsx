import { useMemo } from 'react'
import ReactMarkdown from 'react-markdown'
import type { Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { resolveRepoLink } from '@monorepo/web/src/repoLink'

const remarkPlugins = [remarkGfm]

const externalProtocols = ['http:', 'https:', 'mailto:']

// Whether `href` is an absolute URL that `window.native.openExternal` opens
function isExternal(href: string | undefined): href is string {
  if (href === undefined) return false
  try {
    return externalProtocols.includes(new URL(href).protocol)
  } catch {
    // Relative: no base URL given
    return false
  }
}

// How a link's click is handled: `href` is what the `<a>` shows, `open`
// what a click does
type LinkTarget = { href: string; open: () => Promise<void> }

// Where a link in a body goes, or `null` for plain text:
// - an absolute `http:`, `https:` or `mailto:` URL leaves the dashboard
//   through `window.native.openExternal` (the system browser in Electron, a
//   new tab in a browser);
// - a repo-relative path (`packages/web/src/native.ts`, `resolveRepoLink`)
//   opens that file from `root`, the task's worktree, through
//   `window.native.openPath`, where the host has it (Electron: in the
//   system's default app);
// - anything else (`#anchors`, `../` paths, other protocols, repo paths in
//   the browser build) leads nowhere useful from the dashboard.
function linkTarget(
  href: string | undefined,
  root: string | undefined
): LinkTarget | null {
  if (href === undefined) return null
  if (isExternal(href)) {
    return { href, open: () => window.native.openExternal(href) }
  }
  const { openPath } = window.native
  if (openPath === null || root === undefined) return null
  const path = resolveRepoLink(root, href)
  if (path === null) return null
  return { href, open: () => openPath(path) }
}

// Links keep their `href`, so hover shows where they go and they work with
// the keyboard and screen readers; a click is handled by `linkTarget`'s
// `open`, never by the page (no navigation, no new app window).
function createComponents(root: string | undefined): Components {
  return {
    a: ({ node: _node, href, children, ...props }) => {
      const target = linkTarget(href, root)
      if (target === null) return <span>{children}</span>
      return (
        <a
          {...props}
          href={target.href}
          target="_blank"
          rel="noreferrer"
          onClick={(event) => {
            event.preventDefault()
            target.open().catch((error: unknown) => {
              console.error(error)
            })
          }}
        >
          {children}
        </a>
      )
    },
  }
}

// A task body as Markdown, with GitHub's extensions (tables, task lists,
// strikethrough). Raw HTML in the text is shown as text, never rendered
// (react-markdown's default). Styled by the `.markdown` block in
// `index.css`, with the theme tokens. `root` is the absolute folder that
// repo-relative links resolve against (the task's worktree); without it
// they're plain text.
export function Markdown({
  children,
  root,
}: {
  children: string
  root?: string | undefined
}) {
  const components = useMemo(() => createComponents(root), [root])
  return (
    <div className="markdown">
      <ReactMarkdown remarkPlugins={remarkPlugins} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  )
}
