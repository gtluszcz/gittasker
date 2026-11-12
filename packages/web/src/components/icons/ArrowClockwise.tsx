// Like SF Symbols' `arrow.clockwise` (drawn here, not copied): an open
// circle with an arrowhead at its end, turning clockwise; the top bar's
// Fetch button. As thick as `Plus`. The circle's middle is the icon's, so
// it can spin in place.
export function ArrowClockwise({
  className = 'size-3.5',
}: {
  className?: string
}) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className}>
      <path
        d="M12.6 4.14A6 6 0 1 0 14 8M12.9 1.4v3h-3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
