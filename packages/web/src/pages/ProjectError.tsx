import { Link } from '@tanstack/react-router'
import type { ErrorComponentProps } from '@tanstack/react-router'

// A project the server can't watch (e.g. its folder is gone): the reason
// comes from the server's close message.
export function ProjectError({ error }: ErrorComponentProps) {
  return (
    <main className="mx-auto max-w-3xl p-6">
      <p className="text-gray-700">Can&apos;t open this project.</p>
      <p className="mt-2 text-sm text-red-600">
        {error instanceof Error ? error.message : String(error)}
      </p>
      <Link to="/" className="mt-4 inline-block text-blue-700 underline">
        Back to the start page
      </Link>
    </main>
  )
}
