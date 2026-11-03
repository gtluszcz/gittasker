import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Checkmark } from '@monorepo/web/src/components/icons/Checkmark'
import { createCopyFeedback } from '@monorepo/web/src/copyFeedback'
import type { CopyFeedback, CopyState } from '@monorepo/web/src/copyFeedback'

// A copy button's state and its click: copies `text` through
// `window.native` (each host copies its own way)
function useCopy(): [CopyState, (text: string) => void] {
  const [state, setState] = useState<CopyState>('idle')
  const feedback = useRef<CopyFeedback>(null)
  useEffect(() => {
    const current = createCopyFeedback(setState)
    feedback.current = current
    return () => {
      current.dispose()
    }
  }, [])
  const copy = (text: string) => {
    void feedback.current?.run(() =>
      window.native.copyToClipboard(text).catch((error: unknown) => {
        console.error('Couldn’t copy to the clipboard:', error)
        throw error
      })
    )
  }
  return [state, copy]
}

const message: Record<CopyState, string> = {
  idle: '',
  copied: 'Copied',
  failed: 'Couldn’t copy',
}

// A task's id that copies the **full** id to the clipboard when clicked,
// on a card and in the task dialog. It shows `children` (the id, maybe
// shortened, in the place's font), and for a moment after a click
// "Copied" (or "Couldn't copy") over it, in the same size (`className`);
// the button keeps the id's width, so nothing around it moves when the
// outcome is as wide or narrower. The click doesn't reach what's around
// it, so on a card it doesn't open the task dialog. Screen readers hear
// the outcome from a live region.
export function CopyId({
  id,
  title,
  className = '',
  children,
}: {
  id: string
  // The hover text
  title: string
  // The text size, for the id and the outcome alike
  className?: string
  children: ReactNode
}) {
  const [state, copy] = useCopy()
  return (
    <>
      <button
        type="button"
        title={title}
        aria-label={`Copy id ${id}`}
        onClick={(event) => {
          event.stopPropagation()
          copy(id)
        }}
        className={`-mx-1.5 -my-0.5 inline-grid max-w-[calc(100%+0.75rem)] cursor-pointer rounded-full px-1.5 py-0.5 text-left hover:bg-fill-tertiary focus-visible:outline-2 focus-visible:outline-system-blue active:bg-fill ${className}`}
      >
        <span
          className={`col-start-1 row-start-1 ${state === 'idle' ? '' : 'invisible'}`}
        >
          {children}
        </span>
        {state !== 'idle' && (
          <span
            aria-hidden="true"
            className={`col-start-1 row-start-1 flex items-center gap-0.5 font-sans whitespace-nowrap ${state === 'failed' ? 'text-system-red' : 'text-label'}`}
          >
            {state === 'copied' && <Checkmark className="size-3 shrink-0" />}
            {message[state]}
          </span>
        )}
      </button>
      <span aria-live="polite" className="sr-only">
        {message[state]}
      </span>
    </>
  )
}
