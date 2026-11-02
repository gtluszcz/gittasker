// Like SF Symbols' `wrench.fill` (drawn here, not copied): an open-end
// wrench lying diagonally, its round head with the jaw at the top right
// and the handle's rounded end at the bottom left. Drawn lying flat, head
// on the right, then turned. The chore type's mark.
export function WrenchFill({ className = 'size-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className}>
      <path
        transform="rotate(-45 8 8) translate(-0.3 0)"
        d="M1.4 6.6h8.28a3.6 3.6 0 0 1 6.68.1H13v2.6h3.36a3.6 3.6 0 0 1-6.68.1H1.4a1.4 1.4 0 0 1 0-2.8Z"
        fill="currentColor"
      />
    </svg>
  )
}
