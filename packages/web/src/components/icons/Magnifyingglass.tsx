// Like SF Symbols' `magnifyingglass` (drawn here, not copied): a round lens
// with a short handle going down to the right, as thick as `Xmark`'s
// strokes
export function Magnifyingglass({
  className = 'size-3.5',
}: {
  className?: string
}) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className}>
      <circle
        cx="6.75"
        cy="6.75"
        r="4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M10.1 10.1 13.75 13.75"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  )
}
