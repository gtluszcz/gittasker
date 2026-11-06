// Like SF Symbols' `link` (drawn here, not copied): two rounded chain
// links, linked on a diagonal, open where they pass through each other;
// the Graph's Blockers control. As thick as `LineHorizontal3Decrease`.
export function Link({ className = 'size-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className}>
      <path
        d="M6.6 9.4a2.5 2.5 0 0 0 3.54 0l2.83-2.83a2.5 2.5 0 0 0-3.54-3.54L8.3 4.15M9.4 6.6a2.5 2.5 0 0 0-3.54 0L3.03 9.43a2.5 2.5 0 0 0 3.54 3.54l1.13-1.12"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
