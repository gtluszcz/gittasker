// Like SF Symbols' `chart.bar.fill` hanging upside down (drawn here, not
// copied): three filled bars side by side, hanging from the top, each
// shorter than the one before, like a board's columns of cards. The
// Columns selector's mark when it's compact.
export function ChartBarFill({ className = 'size-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className}>
      <g fill="currentColor">
        <rect x="1.5" y="2" width="3.4" height="12" rx="1" />
        <rect x="6.3" y="2" width="3.4" height="8.5" rx="1" />
        <rect x="11.1" y="2" width="3.4" height="5" rx="1" />
      </g>
    </svg>
  )
}
