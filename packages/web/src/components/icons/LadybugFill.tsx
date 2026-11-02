// Like SF Symbols' `ladybug.fill` (drawn here, not copied): a round shell
// split into two wings, with spots cut out of them, under a half-round head
// with two antennae. The fix type's mark.
export function LadybugFill({ className = 'size-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className}>
      <path
        d="M6.4 2.6 5.3 1.3M9.6 2.6l1.1-1.3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <path d="M5.4 4.5a2.6 2.6 0 0 1 5.2 0Z" fill="currentColor" />
      {/* The wings, half the shell each, a gap between them; the spots are
          holes (`evenodd`) */}
      <path
        fillRule="evenodd"
        fill="currentColor"
        d="M7.5 5.53a4.85 4.85 0 0 0 0 9.64ZM5.6 7.4a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm-.2 3.6a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8Z"
      />
      <path
        fillRule="evenodd"
        fill="currentColor"
        d="M8.5 5.53a4.85 4.85 0 0 1 0 9.64ZM10.4 7.4a1 1 0 1 1 0 2 1 1 0 0 1 0-2Zm.2 3.6a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8Z"
      />
    </svg>
  )
}
