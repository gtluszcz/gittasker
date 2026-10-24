import { Link } from '@tanstack/react-router'

function NotFound({ message }: { message: string }) {
  return (
    <main className="mx-auto max-w-3xl p-6">
      <p className="text-gray-700">{message}</p>
      <Link to="/" className="mt-4 inline-block text-blue-700 underline">
        Back to the start page
      </Link>
    </main>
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
