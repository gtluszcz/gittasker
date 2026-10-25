import { useEffect, useRef } from 'react'
import type { MouseEvent, ReactNode, RefObject } from 'react'
import { Xmark } from '@monorepo/web/src/components/icons/Xmark'
import { Markdown } from '@monorepo/web/src/components/Markdown'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'
import { folderName } from '@monorepo/web/src/projectsQuery'
import { statusDot, statusLabel, typeLabel } from '@monorepo/web/src/taskStatus'

type TaskDialogProps = {
  // The task to show; `undefined` closes the dialog (none is open, or the
  // open one left the board: removed, or its file became unreadable)
  task: ParsedProjectTask | undefined
  // The board's tasks by id, for the related tasks' titles
  tasksById: ReadonlyMap<string, ParsedProjectTask>
  // A related task was clicked: show it instead
  onShow: (taskId: string) => void
  // The dialog closed (the X, a click outside, Escape, or no task)
  onClose: () => void
}

// One task's details, in a native modal `<dialog>` over almost the whole
// window (`showModal()`: backdrop, focus trap and Escape for free). The wide
// column has the title, summary and body (Markdown), the narrow one every
// other field. Read-only; the task comes live from the project store, so
// edits to its file show up while it's open.
export function TaskDialog({
  task,
  tasksById,
  onShow,
  onClose,
}: TaskDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  // Where the last press started: a click outside closes the dialog only
  // if it started outside too, so a text selection dragged out of the
  // dialog doesn't close it
  const pressedOutside = useRef(false)
  const taskId = task?.task.id

  // The focus starts on the title, for a task just opened and for another
  // one shown in the same dialog (a related task: its button is gone).
  // Otherwise `showModal()` would focus the first focusable element, the
  // scrolling column, with a focus ring around all of it.
  useEffect(() => {
    const element = dialog.current
    if (element === null) return
    if (taskId === undefined) {
      if (element.open) element.close()
      return
    }
    if (!element.open) element.showModal()
    title.current?.focus()
  }, [taskId])

  // The dialog's box is filled by its content, so a press on the dialog
  // element itself is on the backdrop, outside the box
  const isOutside = (event: MouseEvent) => event.target === event.currentTarget

  return (
    <dialog
      ref={dialog}
      aria-labelledby="task-dialog-title"
      onClose={onClose}
      onMouseDown={(event) => {
        pressedOutside.current = isOutside(event)
      }}
      onClick={(event) => {
        if (pressedOutside.current && isOutside(event)) dialog.current?.close()
      }}
      className="fixed inset-6 m-0 h-auto max-h-none w-auto max-w-none overflow-hidden rounded-xl bg-grouped-secondary text-label backdrop:bg-backdrop"
    >
      {task !== undefined && (
        <div className="flex h-full flex-col overflow-y-auto overscroll-contain md:flex-row md:overflow-hidden">
          {/* Keyed by task: another task starts at the top */}
          <div
            key={task.task.id}
            className="min-w-0 flex-1 px-8 pt-7 pb-8 md:overflow-y-auto md:overscroll-contain"
          >
            <TaskMain task={task} titleRef={title} />
          </div>
          <aside className="shrink-0 border-t border-separator bg-grouped px-6 pt-7 pb-8 md:w-80 md:overflow-y-auto md:overscroll-contain md:border-t-0 md:border-l">
            <TaskFields task={task} tasksById={tasksById} onShow={onShow} />
          </aside>
        </div>
      )}
      {/* After the content in the page, but on top of it, in the top right
          corner */}
      <button
        type="button"
        aria-label="Close"
        onClick={() => dialog.current?.close()}
        className="absolute top-3 right-3 rounded-full bg-fill-tertiary p-2 text-label-secondary hover:bg-fill focus-visible:outline-2 focus-visible:outline-system-blue"
      >
        <Xmark />
      </button>
    </dialog>
  )
}

// The wide column: title, summary (left out when empty, as in files from
// before format version 4) and the body
function TaskMain({
  task,
  titleRef,
}: {
  task: ParsedProjectTask
  titleRef: RefObject<HTMLHeadingElement | null>
}) {
  const { content } = task
  // Muted and struck through when cancelled, like the card
  const cancelled = content.status === 'cancelled'
  return (
    <>
      <h2
        ref={titleRef}
        id="task-dialog-title"
        tabIndex={-1}
        className={`pr-10 text-2xl leading-tight font-bold tracking-tight outline-none ${cancelled ? 'text-label-tertiary line-through' : 'text-label'}`}
      >
        {content.title}
      </h2>
      {content.summary !== '' && (
        <p className="mt-3 text-[17px] leading-relaxed text-label-secondary">
          {content.summary}
        </p>
      )}
      {content.description.trim() !== '' && (
        <div className="mt-6 border-t border-separator pt-6">
          <Markdown>{content.description}</Markdown>
        </div>
      )}
    </>
  )
}

// The narrow column: every other field, as labelled rows; a row with no
// value is left out
function TaskFields({
  task,
  tasksById,
  onShow,
}: {
  task: ParsedProjectTask
  tasksById: ReadonlyMap<string, ParsedProjectTask>
  onShow: (taskId: string) => void
}) {
  const { content } = task
  return (
    <dl className="space-y-5 text-[15px]">
      <Field label="Status">
        <span className="flex items-center gap-2">
          <span
            className={`size-2.5 shrink-0 rounded-full ${statusDot[content.status]}`}
          />
          {statusLabel[content.status]}
        </span>
      </Field>
      <Field label="Type">{typeLabel[content.type]}</Field>
      <Field label="Id">
        <span className="block font-mono text-[13px] break-all select-all">
          {task.task.id}
        </span>
      </Field>
      <Field label="Worktree">
        <span title={task.worktreePath}>{folderName(task.worktreePath)}</span>
        <span className="mt-0.5 block text-xs break-all text-label-secondary">
          {task.worktreePath}
        </span>
      </Field>
      <Field label="File">
        <span className="block font-mono text-xs break-all text-label-secondary">
          {task.task.path}
        </span>
      </Field>
      <Field label="Updated">
        <time dateTime={content.updatedAt} title={content.updatedAt}>
          {formatTime(content.updatedAt)}
        </time>
      </Field>
      {content.areas.length > 0 && (
        <Field label="Areas">
          <ul className="flex flex-wrap gap-1.5">
            {content.areas.map((area) => (
              <li
                key={area}
                className="rounded-full bg-fill-tertiary px-2.5 py-0.5 text-[13px] text-label-secondary"
              >
                {area}
              </li>
            ))}
          </ul>
        </Field>
      )}
      {content.related.length > 0 && (
        <Field label="Related">
          <ul className="-mx-2 space-y-0.5">
            {content.related.map((id) => (
              <li key={id}>
                <RelatedTask id={id} task={tasksById.get(id)} onShow={onShow} />
              </li>
            ))}
          </ul>
        </Field>
      )}
      {content.pr !== null && <Field label="PR">#{content.pr}</Field>}
      <Field label="Format version">{content.version}</Field>
    </dl>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="mb-1 text-[13px] font-medium tracking-wide text-label-secondary uppercase">
        {label}
      </dt>
      <dd>{children}</dd>
    </div>
  )
}

// A related task: its title and id, a button that shows it in the same
// dialog. An id that isn't on the board (unknown, or its file can't be
// read) is just the id.
function RelatedTask({
  id,
  task,
  onShow,
}: {
  id: string
  task: ParsedProjectTask | undefined
  onShow: (taskId: string) => void
}) {
  const idLine = (
    <span className="block font-mono text-xs break-all text-label-secondary">
      {id}
    </span>
  )
  if (task === undefined)
    return <span className="block px-2 py-1">{idLine}</span>
  const cancelled = task.content.status === 'cancelled'
  return (
    <button
      type="button"
      onClick={() => {
        onShow(id)
      }}
      className="block w-full rounded-lg px-2 py-1 text-left hover:bg-fill-tertiary focus-visible:outline-2 focus-visible:outline-system-blue"
    >
      <span
        className={`block leading-snug ${cancelled ? 'text-label-tertiary line-through' : 'text-system-blue'}`}
      >
        {task.content.title}
      </span>
      {idLine}
    </button>
  )
}

// `updatedAt` in the viewer's locale and time zone, e.g. "Oct 25, 2026,
// 12:15 PM"
function formatTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}
