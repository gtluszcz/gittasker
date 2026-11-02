// Like SF Symbols' `bookmark.fill` (drawn here, not copied), lying on its
// side: a ribbon banner, rounded at the left end, with a swallowtail notch
// cut into the right end. The feature type's mark.
export function BookmarkFill({ className = 'size-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className}>
      <path
        d="M2.75 4.25H14.5L11.5 8l3 3.75H2.75a1.5 1.5 0 0 1-1.5-1.5v-4.5a1.5 1.5 0 0 1 1.5-1.5Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="0.5"
        strokeLinejoin="round"
      />
    </svg>
  )
}
