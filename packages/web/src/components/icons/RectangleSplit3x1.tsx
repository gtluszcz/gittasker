// Like SF Symbols' `rectangle.split.3x1` (drawn here, not copied): three
// columns side by side
export function RectangleSplit3x1({
  className = 'size-4',
}: {
  className?: string
}) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className}>
      <g fill="none" stroke="currentColor" strokeWidth="1.4">
        <rect x="1.5" y="2.5" width="3.4" height="11" rx="1" />
        <rect x="6.3" y="2.5" width="3.4" height="11" rx="1" />
        <rect x="11.1" y="2.5" width="3.4" height="11" rx="1" />
      </g>
    </svg>
  )
}
