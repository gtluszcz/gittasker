// Like SF Symbols' `rectangle.split.1x3` (drawn here, not copied): three
// rows, one under the other
export function RectangleSplit1x3({
  className = 'size-4',
}: {
  className?: string
}) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className}>
      <g fill="none" stroke="currentColor" strokeWidth="1.4">
        <rect x="1.5" y="1.5" width="13" height="3.4" rx="1" />
        <rect x="1.5" y="6.3" width="13" height="3.4" rx="1" />
        <rect x="1.5" y="11.1" width="13" height="3.4" rx="1" />
      </g>
    </svg>
  )
}
