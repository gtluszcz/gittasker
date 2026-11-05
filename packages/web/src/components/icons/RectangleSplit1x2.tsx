// Like SF Symbols' `rectangle.split.1x2` (drawn here, not copied): a
// rectangle split into two halves, one above the other (splitting a pane)
export function RectangleSplit1x2({
  className = 'size-4',
}: {
  className?: string
}) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className}>
      <g fill="none" stroke="currentColor" strokeWidth="1.4">
        <rect x="1.5" y="2.5" width="13" height="11" rx="2" />
        <path d="M1.5 8h13" />
      </g>
    </svg>
  )
}
