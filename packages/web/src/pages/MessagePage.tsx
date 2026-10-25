import type { ReactNode } from 'react'

// The not-found, error and pending pages: one small rounded card in the
// middle of the grouped background
export function MessagePage({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-16">
      <div className="rounded-xl bg-grouped-secondary px-4 py-4">
        {children}
      </div>
    </main>
  )
}
