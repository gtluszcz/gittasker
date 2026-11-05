// Like SF Symbols' `plus` (drawn here, not copied): two crossing strokes,
// as thick as `Xmark`'s; the Graph's zoom in button
export function Plus({ className = 'size-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className}>
      <path
        d="M8 3v10M3 8h10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  )
}
