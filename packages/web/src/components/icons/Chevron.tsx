const rotation = {
  right: '',
  left: 'rotate-180',
  down: 'rotate-90',
  up: '-rotate-90',
} as const

export type ChevronDirection = keyof typeof rotation

// Like SF Symbols' `chevron.right` (drawn here, not copied), turned to
// point `direction`
export function Chevron({
  direction,
  className = 'size-3.5',
}: {
  direction: ChevronDirection
  className?: string
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={`${className} ${rotation[direction]}`}
    >
      <path
        d="M6 3.5 10.5 8 6 12.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
