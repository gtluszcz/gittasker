// Like SF Symbols' `lock.fill` (drawn here, not copied): a filled padlock
// body under a rounded shackle, the shackle as thick as `Chevron`'s stroke
export function LockFill({ className = 'size-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className}>
      <path
        d="M5.25 7.25V5a2.75 2.75 0 0 1 5.5 0v2.25"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <rect x="3" y="7" width="10" height="7.5" rx="2" fill="currentColor" />
    </svg>
  )
}
