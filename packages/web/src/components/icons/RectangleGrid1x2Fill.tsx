// Like SF Symbols' `rectangle.grid.1x2.fill` (drawn here, not copied):
// two filled rounded rectangles, one above the other, like a column's
// sections. The Sections selector's mark when it's compact.
export function RectangleGrid1x2Fill({
  className = 'size-4',
}: {
  className?: string
}) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className}>
      <g fill="currentColor">
        <rect x="1.5" y="2" width="13" height="5.4" rx="1.2" />
        <rect x="1.5" y="8.6" width="13" height="5.4" rx="1.2" />
      </g>
    </svg>
  )
}
