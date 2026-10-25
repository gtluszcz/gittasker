import { MessagePage } from '@monorepo/web/src/pages/MessagePage'

// Shown while a route waits for the first snapshot
export function Pending() {
  return (
    <MessagePage>
      <p className="text-[15px] text-label-secondary">Loading…</p>
    </MessagePage>
  )
}
