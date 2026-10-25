import { Link } from '@tanstack/react-router'
import { MessagePage } from '@monorepo/web/src/pages/MessagePage'

function NotFound({ message }: { message: string }) {
  return (
    <MessagePage>
      <p className="text-[17px] text-label">{message}</p>
      <BackLink />
    </MessagePage>
  )
}

// A `/projects/<id>` that isn't a stored project
export function ProjectNotFound() {
  return <NotFound message="Project not found." />
}

// Any path no route matches
export function PageNotFound() {
  return <NotFound message="Page not found." />
}

export function BackLink() {
  return (
    <Link
      to="/"
      className="mt-4 inline-block text-[15px] text-system-blue hover:opacity-70"
    >
      Back to the start page
    </Link>
  )
}
