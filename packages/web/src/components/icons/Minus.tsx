// Like SF Symbols' `minus` (drawn here, not copied): one level stroke, as
// thick and as long as `Plus`'s; the Graph's zoom out button
export function Minus({ className = 'size-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className}>
      <path
        d="M3 8h10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  )
}
