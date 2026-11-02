// Like SF Symbols' `eye` (drawn here, not copied): an almond-shaped
// outline, pointed at both ends, around a filled round pupil
export function Eye({ className = 'size-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className}>
      <path
        d="M1.25 8C2.9 5.15 5.25 3.5 8 3.5S13.1 5.15 14.75 8C13.1 10.85 10.75 12.5 8 12.5S2.9 10.85 1.25 8Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="8" r="2.4" fill="currentColor" />
    </svg>
  )
}
