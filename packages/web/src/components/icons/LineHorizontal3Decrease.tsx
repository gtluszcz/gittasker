// Like SF Symbols' `line.3.horizontal.decrease` (drawn here, not copied):
// three centred strokes, each shorter than the one above, the filter
// symbol; as thick as `Chevron`'s
export function LineHorizontal3Decrease({
  className = 'size-3.5',
}: {
  className?: string
}) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className}>
      <path
        d="M2 4.25H14M4.25 8H11.75M6.5 11.75H9.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  )
}
