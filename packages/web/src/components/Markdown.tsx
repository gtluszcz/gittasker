import ReactMarkdown from 'react-markdown'
import type { Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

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

// Links leave the dashboard through `window.native.openExternal` (the
// system browser in Electron, a new tab in a browser). The `href` stays, so
// hover shows the URL and the link works with the keyboard and screen
// readers. Other links (relative paths, `#anchors`, other protocols) lead
// nowhere useful from the dashboard, so they're plain text.
const components: Components = {
  a: ({ node: _node, href, children, ...props }) => {
    if (!isExternal(href)) return <span>{children}</span>
    return (
      <a
        {...props}
        href={href}
        target="_blank"
        rel="noreferrer"
        onClick={(event) => {
          event.preventDefault()
          window.native.openExternal(href).catch((error: unknown) => {
            console.error(error)
          })
        }}
      >
        {children}
      </a>
    )
  },
}

// A task body as Markdown, with GitHub's extensions (tables, task lists,
// strikethrough). Raw HTML in the text is shown as text, never rendered
// (react-markdown's default). Styled by the `.markdown` block in
// `index.css`, with the theme tokens.
export function Markdown({ children }: { children: string }) {
  return (
    <div className="markdown">
      <ReactMarkdown remarkPlugins={remarkPlugins} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  )
}
