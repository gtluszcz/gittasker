import { useEffect, useId, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { BOARD_FIELDS } from '@monorepo/web/src/boardFields'
import { Checkmark } from '@monorepo/web/src/components/icons/Checkmark'
import { Magnifyingglass } from '@monorepo/web/src/components/icons/Magnifyingglass'
import { Xmark } from '@monorepo/web/src/components/icons/Xmark'
import { Mark } from '@monorepo/web/src/components/Mark'
import { Popover } from '@monorepo/web/src/components/Popover'
import { CONTROL_ICON, CONTROL_SIZE } from '@monorepo/web/src/controls'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'
import { matchTasks, moveActive } from '@monorepo/web/src/rootSearch'

// How many of an id's characters an option shows, like a card's Id item
const SHORT_ID_LENGTH = 8

// The Graph's root picker, at the start of its controls row: a text box
// that lists the project's tasks whose title contains what's typed
// (`matchTasks`; never a cancelled one), to pick the task the graph starts
// from. The ARIA
// combobox pattern, with a listbox in a `Popover` (list autocomplete,
// the first match active as you type): Down and Up open the list and move
// through it (wrapping), Enter picks the active task, Escape closes the
// list, or clears the box when it's closed; Tab and a press outside close
// it. The focus stays in the box; the active option is
// `aria-activedescendant`. Not editing, the box shows the root's title
// (live); leaving it after typing puts that back. Clearing the box (its X,
// Escape, or leaving it empty) clears the root, which empties the graph.
// It takes the row's free space and is what shrinks when the pane narrows.
export function RootCombobox({
  tasks,
  root,
  onPick,
  onClear,
}: {
  // The project's parsed tasks, in the board's order (broken files are
  // never listed)
  tasks: readonly ParsedProjectTask[]
  // The root's task, if one is picked and it's there. A cancelled root
  // isn't listed, but the box still shows its title, so it can be cleared.
  root: ParsedProjectTask | undefined
  onPick: (taskId: string) => void
  onClear: () => void
}) {
  const listId = useId()
  // What's typed; `undefined` while not editing (the box shows the root)
  const [query, setQuery] = useState<string | undefined>(undefined)
  const [open, setOpen] = useState(false)
  // The active option's index in `options`
  const [active, setActive] = useState<number | undefined>(undefined)
  const text = query ?? root?.content.title ?? ''
  const options = matchTasks(tasks, query ?? '')
  const activeTask = active === undefined ? undefined : options[active]
  const optionId = (task: ParsedProjectTask) => `${listId}-${task.task.id}`

  // The active option stays in view as the arrows move through a long list
  const activeId =
    open && activeTask !== undefined ? optionId(activeTask) : undefined
  useEffect(() => {
    if (activeId !== undefined) {
      document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' })
    }
  }, [activeId])

  const close = () => {
    setOpen(false)
    setActive(undefined)
  }
  const pick = (task: ParsedProjectTask) => {
    onPick(task.task.id)
    setQuery(undefined)
    close()
  }
  const clear = () => {
    onClear()
    setQuery(undefined)
    close()
  }
  // Opens the list with the root active (not editing) or the first match,
  // or, going up, the last one
  const openList = (step: 1 | -1) => {
    setOpen(true)
    const current =
      query === undefined && root !== undefined
        ? options.findIndex((task) => task.task.id === root.task.id)
        : -1
    setActive(
      current === -1 ? moveActive(options.length, undefined, step) : current
    )
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault()
        const step = event.key === 'ArrowDown' ? 1 : -1
        if (!open) openList(step)
        else setActive(moveActive(options.length, active, step))
        return
      }
      case 'Enter':
        if (open && activeTask !== undefined) {
          event.preventDefault()
          pick(activeTask)
        } else if (query !== undefined && query.trim() === '') {
          event.preventDefault()
          clear()
        }
        return
      case 'Escape':
        event.preventDefault()
        if (open) close()
        else if (text !== '' || root !== undefined) clear()
        return
      case 'Tab':
        close()
        return
    }
  }

  return (
    <Popover
      label={undefined}
      open={open}
      onDismiss={close}
      width="w-96"
      className="max-w-96 flex-1"
    >
      <div className="relative flex items-center">
        <Magnifyingglass
          className={`${CONTROL_ICON} pointer-events-none absolute left-1.5 text-label-secondary`}
        />
        <input
          type="text"
          role="combobox"
          aria-label="Graph root task"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          autoComplete="off"
          spellCheck={false}
          placeholder="Find a task…"
          title={root?.content.title}
          value={text}
          onChange={(event) => {
            const typed = event.target.value
            setQuery(typed)
            setOpen(true)
            // Typing makes the first match active, so Enter picks it
            setActive(typed.trim() === '' ? undefined : 0)
          }}
          onKeyDown={onKeyDown}
          onFocus={(event) => {
            // So typing replaces the root's title
            event.target.select()
          }}
          onClick={() => {
            if (!open) openList(1)
          }}
          onBlur={() => {
            close()
            if (query !== undefined && query.trim() === '') onClear()
            setQuery(undefined)
          }}
          className={`${CONTROL_SIZE} w-full min-w-0 truncate rounded-md bg-fill pr-6 pl-6 text-label placeholder:text-label-secondary focus-visible:outline-2 focus-visible:outline-system-blue`}
        />
        {text !== '' && (
          <button
            type="button"
            aria-label="Clear the graph root"
            title="Clear"
            onClick={clear}
            className="absolute right-0.5 flex size-4.5 items-center justify-center rounded text-label-secondary hover:bg-fill-tertiary hover:text-label focus-visible:outline-2 focus-visible:outline-system-blue"
          >
            <Xmark className="size-3" />
          </button>
        )}
      </div>
      <div>
        <div
          id={listId}
          role="listbox"
          aria-label="Tasks"
          className="max-h-80 overflow-y-auto"
        >
          {options.map((task, index) => (
            <RootOption
              key={task.task.id}
              id={optionId(task)}
              task={task}
              active={index === active}
              current={task.task.id === root?.task.id}
              onPick={() => {
                pick(task)
              }}
            />
          ))}
        </div>
        {options.length === 0 && (
          <p className="px-2.5 py-1.5 text-label-secondary">
            No task’s title contains “{query?.trim()}” (cancelled tasks aren’t
            listed)
          </p>
        )}
      </div>
    </Popover>
  )
}

// One task in the list: a check mark on the current root, then the type's
// icon, the title (cut short), the status's dot and the short id, enough
// to tell tasks with similar titles apart. A press doesn't move the focus
// out of the box.
function RootOption({
  id,
  task,
  active,
  current,
  onPick,
}: {
  id: string
  task: ParsedProjectTask
  active: boolean
  current: boolean
  onPick: () => void
}) {
  const { type, status, title } = task.content
  const typeName = BOARD_FIELDS.type.label(type)
  const statusName = BOARD_FIELDS.status.label(status)
  return (
    <div
      id={id}
      role="option"
      aria-selected={active}
      aria-checked={current}
      title={`${title}\n${typeName} · ${statusName} · ${task.task.id}`}
      onMouseDown={(event) => {
        event.preventDefault()
      }}
      onClick={onPick}
      className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-label select-none hover:bg-fill-tertiary ${active ? 'bg-fill-tertiary' : ''}`}
    >
      <span className="flex size-3.5 shrink-0 items-center text-system-blue">
        {current && <Checkmark />}
      </span>
      <Mark mark={BOARD_FIELDS.type.mark?.(type)} />
      <span className="sr-only">{typeName}</span>
      <span className="min-w-0 flex-1 truncate">{title}</span>
      <Mark mark={BOARD_FIELDS.status.mark?.(status)} small />
      <span className="sr-only">{statusName}</span>
      <span className="shrink-0 font-mono text-xs text-label-secondary">
        {task.task.id.slice(0, SHORT_ID_LENGTH)}
      </span>
    </div>
  )
}
