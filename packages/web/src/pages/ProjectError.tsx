import type { ErrorComponentProps } from '@tanstack/react-router'
import { MessagePage } from '@monorepo/web/src/pages/MessagePage'
import { BackLink } from '@monorepo/web/src/pages/NotFound'

// A project the server can't watch (e.g. its folder is gone): the reason
// comes from the server's close message.
export function ProjectError({ error }: ErrorComponentProps) {
  return (
    <MessagePage>
      <p className="text-[17px] text-label">Can&apos;t open this project.</p>
      <p className="mt-2 text-[13px] text-system-red">
        {error instanceof Error ? error.message : String(error)}
      </p>
      <BackLink />
    </MessagePage>
  )
}
