// Like SF Symbols' `rectangle.split.2x1` (drawn here, not copied): a
// rectangle split into two halves side by side (splitting a pane)
export function RectangleSplit2x1({
  className = 'size-4',
}: {
  className?: string
}) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className}>
      <g fill="none" stroke="currentColor" strokeWidth="1.4">
        <rect x="1.5" y="2.5" width="13" height="11" rx="2" />
        <path d="M8 2.5v11" />
      </g>
    </svg>
  )
}
