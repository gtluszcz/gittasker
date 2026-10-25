import ReactMarkdown from 'react-markdown'
import type { Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

const remarkPlugins = [remarkGfm]

// Links leave the dashboard: they open in a new tab or window
const components: Components = {
  a: ({ node: _node, ...props }) => (
    <a {...props} target="_blank" rel="noreferrer" />
  ),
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
