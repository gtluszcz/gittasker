import { useEffect, useId, useRef } from 'react'
import type { MouseEvent, ReactNode, RefObject } from 'react'
import { describeBlockers } from '@monorepo/web/src/blockers'
import type { Blocker, BlockerLookup } from '@monorepo/web/src/blockers'
import { formatTime } from '@monorepo/web/src/boardFields'
import { CopyId } from '@monorepo/web/src/components/CopyId'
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
  // Where the blockers (`blockedBy`) are looked up: on the whole board,
  // with the tasks the filters hide, for their statuses
  blockerLookup: BlockerLookup
  // The project's page on GitHub, for the PR link (`null`: the PR number is
  // plain text)
  githubUrl: string | null
  // A related task or a blocker was clicked: show it instead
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
  blockerLookup,
  githubUrl,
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
  // Every board pane has its own dialog, so the title's id is unique
  const titleId = useId()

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
      aria-labelledby={titleId}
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
            <TaskMain task={task} titleId={titleId} titleRef={title} />
          </div>
          <aside className="shrink-0 border-t border-separator bg-grouped px-6 pt-7 pb-8 md:w-80 md:overflow-y-auto md:overscroll-contain md:border-t-0 md:border-l">
            <TaskFields
              task={task}
              tasksById={tasksById}
              blockerLookup={blockerLookup}
              githubUrl={githubUrl}
              onShow={onShow}
            />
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
  titleId,
  titleRef,
}: {
  task: ParsedProjectTask
  titleId: string
  titleRef: RefObject<HTMLHeadingElement | null>
}) {
  const { content } = task
  return (
    <>
      <h2
        ref={titleRef}
        id={titleId}
        tabIndex={-1}
        className="pr-10 text-2xl leading-tight font-bold tracking-tight text-label outline-none"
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
          {/* A copy on the remote has no files here to open */}
          <Markdown
            root={
              task.source.kind === 'worktree' ? task.source.path : undefined
            }
          >
            {content.description}
          </Markdown>
        </div>
      )}
    </>
  )
}

// The narrow column: every other field, as labelled rows; a row with no
// value is left out. The blockers come right after the status: together
// they say whether the task can start.
function TaskFields({
  task,
  tasksById,
  blockerLookup,
  githubUrl,
  onShow,
}: {
  task: ParsedProjectTask
  tasksById: ReadonlyMap<string, ParsedProjectTask>
  blockerLookup: BlockerLookup
  githubUrl: string | null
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
      {task.draft && (
        <Field label="Draft">
          <span className="text-label-secondary">
            Not on the final branch yet
          </span>
        </Field>
      )}
      {content.blockedBy.length > 0 && (
        <Field label="Blocked by">
          <ul className="-mx-2 space-y-0.5">
            {describeBlockers(content.blockedBy, blockerLookup).map(
              (blocker) => (
                <li key={blocker.id}>
                  <BlockingTask blocker={blocker} onShow={onShow} />
                </li>
              )
            )}
          </ul>
        </Field>
      )}
      <Field label="Type">{typeLabel[content.type]}</Field>
      <Field label="Id">
        <CopyId id={task.task.id} title="Click to copy" className="text-[13px]">
          <span className="font-mono break-all">{task.task.id}</span>
        </CopyId>
      </Field>
      {task.source.kind === 'worktree' ? (
        <Field label="Worktree">
          <span title={task.source.path}>{folderName(task.source.path)}</span>
          <span className="mt-0.5 block text-xs break-all text-label-secondary">
            {task.source.path}
          </span>
        </Field>
      ) : (
        <Field label="Remote branch">
          <span className="break-all">{task.source.branch}</span>
          <span className="mt-0.5 block text-xs text-label-secondary">
            Not on this machine
          </span>
        </Field>
      )}
      <Field label="File">
        <span className="block font-mono text-xs break-all text-label-secondary">
          {task.task.path}
        </span>
      </Field>
      <Field label="Created">
        <Time iso={content.createdAt} />
      </Field>
      <Field label="Updated">
        <Time iso={content.updatedAt} />
      </Field>
      {content.tags.length > 0 && (
        <Field label="Tags">
          <Chips items={content.tags} />
        </Field>
      )}
      {content.areas.length > 0 && (
        <Field label="Areas">
          <Chips items={content.areas} />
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
      {content.pr !== null && (
        <Field label="PR">
          <PullRequest number={content.pr} githubUrl={githubUrl} />
        </Field>
      )}
      <Field label="Format version">{content.version}</Field>
    </dl>
  )
}

// A list of texts (tags, areas) as rounded chips, in the task's order
function Chips({ items }: { items: readonly string[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <li
          key={item}
          className="rounded-full bg-fill-tertiary px-2.5 py-0.5 text-[13px] text-label-secondary"
        >
          {item}
        </li>
      ))}
    </ul>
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
  return (
    <button
      type="button"
      onClick={() => {
        onShow(id)
      }}
      className="block w-full rounded-lg px-2 py-1 text-left hover:bg-fill-tertiary focus-visible:outline-2 focus-visible:outline-system-blue"
    >
      <span className="block leading-snug text-system-blue">
        {task.content.title}
      </span>
      {idLine}
    </button>
  )
}

// A blocker: its title, then its status (the dot and the name, so it's
// visible whether it's finished) and id. A blocker the filters show is a
// button that shows it in the same dialog; one they hide is plain text with
// the same details. An id with no task on the board (unknown, or its file
// can't be read) is the id and why its status isn't known.
function BlockingTask({
  blocker,
  onShow,
}: {
  blocker: Blocker
  onShow: (taskId: string) => void
}) {
  const idText = <span className="font-mono break-all">{blocker.id}</span>
  if (blocker.kind !== 'task') {
    return (
      <span className="block px-2 py-1 text-xs text-label-secondary">
        {idText}
        <span className="block text-label-tertiary">
          {blocker.kind === 'unknown'
            ? 'No task with this id'
            : "The task's file can't be read"}
        </span>
      </span>
    )
  }
  const { content } = blocker.task
  const details = (
    <>
      <span
        className={`block leading-snug ${blocker.shown ? 'text-system-blue' : 'text-label'}`}
      >
        {content.title}
      </span>
      <span className="mt-0.5 flex items-baseline gap-1.5 text-xs text-label-secondary">
        <span
          className={`size-2 shrink-0 self-center rounded-full ${statusDot[content.status]}`}
        />
        <span className="shrink-0">{statusLabel[content.status]}</span>
        <span aria-hidden="true">·</span>
        {idText}
      </span>
    </>
  )
  if (!blocker.shown) return <span className="block px-2 py-1">{details}</span>
  return (
    <button
      type="button"
      onClick={() => {
        onShow(blocker.id)
      }}
      className="block w-full rounded-lg px-2 py-1 text-left hover:bg-fill-tertiary focus-visible:outline-2 focus-visible:outline-system-blue"
    >
      {details}
    </button>
  )
}

// A PR number, `#16`: a link to the pull request when the project is on
// GitHub, otherwise plain text. Like the links in task bodies (`Markdown`),
// it opens through `window.native.openExternal` (the system browser in
// Electron, a new tab in a browser); the `href` stays, so hover shows the
// URL and the link works with the keyboard and screen readers.
function PullRequest({
  number,
  githubUrl,
}: {
  number: number
  githubUrl: string | null
}) {
  if (githubUrl === null) return <>#{number}</>
  const href = `${githubUrl}/pull/${String(number)}`
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      onClick={(event) => {
        event.preventDefault()
        window.native.openExternal(href).catch((error: unknown) => {
          console.error(error)
        })
      }}
      className="rounded text-system-blue hover:underline focus-visible:outline-2 focus-visible:outline-system-blue"
    >
      #{number}
    </a>
  )
}

// A task's time (`createdAt`, `updatedAt`), formatted (`formatTime`); the
// exact ISO time shows on hover.
function Time({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} title={iso}>
      {formatTime(iso)}
    </time>
  )
}
