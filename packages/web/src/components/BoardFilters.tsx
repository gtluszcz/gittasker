import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  describeCondition,
  filterChoices,
  inChoiceOrder,
  removeFilter,
  setFilter,
  unfilteredFields,
} from '@monorepo/web/src/boardFilters'
import type {
  BoardFilter,
  FilterCondition,
  FilterFields,
} from '@monorepo/web/src/boardFilters'
import type { BoardField } from '@monorepo/web/src/boardGrouping'
import { Chevron } from '@monorepo/web/src/components/icons/Chevron'
import { LineHorizontal3Decrease } from '@monorepo/web/src/components/icons/LineHorizontal3Decrease'
import { Xmark } from '@monorepo/web/src/components/icons/Xmark'
import { Mark } from '@monorepo/web/src/components/Mark'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'

// What the popover is open for: the Filter button (the list of fields,
// then the picked field's values), or a chip (its filter's values)
type Editing<Id extends string> =
  | { from: 'button'; field: Id | undefined }
  | { from: 'chip'; field: Id }

// The board's filters, at the left end of the toolbar: the Filter button,
// a chip per filter, then Reset (only with filters). The chips wrap onto
// more lines when they don't fit. Knows no field: it offers `fieldIds`
// (one filter each), and shows everything through the fields' own `name`,
// `label` and `mark`.
export function BoardFilters<Id extends string>({
  fields,
  fieldIds,
  tasks,
  filters,
  onChange,
}: {
  fields: FilterFields<Id>
  // The fields offered, in this order
  fieldIds: readonly Id[]
  // All the board's tasks, unfiltered: an open-ended field's values are
  // picked from theirs
  tasks: readonly ParsedProjectTask[]
  filters: readonly BoardFilter<Id>[]
  onChange: (filters: readonly BoardFilter<Id>[]) => void
}) {
  const [editing, setEditing] = useState<Editing<Id> | undefined>(undefined)
  const filterButton = useRef<HTMLButtonElement>(null)
  const addable = unfilteredFields(fieldIds, filters)
  // The field picked for a new filter, if any
  const adding = editing?.from === 'button' ? editing.field : undefined
  const close = () => {
    setEditing(undefined)
  }
  const apply = (field: Id, groups: readonly string[]) => {
    onChange(
      setFilter(filters, { field, condition: { kind: 'oneOf', groups } })
    )
    close()
  }
  // The chip or Reset that had the focus is gone
  const focusFilterButton = () => {
    filterButton.current?.focus()
  }

  return (
    <div className="flex min-w-60 grow basis-0 flex-wrap items-center gap-2">
      <Popover
        label="Add a filter"
        open={editing?.from === 'button'}
        onDismiss={close}
      >
        <button
          ref={filterButton}
          type="button"
          disabled={addable.length === 0}
          title={addable.length === 0 ? 'Every field has a filter' : undefined}
          aria-haspopup="dialog"
          aria-expanded={editing?.from === 'button'}
          onClick={() => {
            setEditing(
              editing?.from === 'button'
                ? undefined
                : { from: 'button', field: undefined }
            )
          }}
          className="flex h-7 items-center gap-1.5 rounded-lg bg-fill px-3 text-[13px] text-label hover:bg-fill/70 focus-visible:outline-2 focus-visible:outline-system-blue disabled:text-label-tertiary disabled:hover:bg-fill"
        >
          <LineHorizontal3Decrease />
          Filter
        </button>
        {editing?.from === 'button' &&
          (adding === undefined ? (
            <FieldList
              key="fields"
              ids={addable}
              fields={fields}
              onPick={(field) => {
                setEditing({ from: 'button', field })
              }}
            />
          ) : (
            <GroupPicker
              key={adding}
              field={fields[adding]}
              tasks={tasks}
              initial={[]}
              submitLabel="Add"
              onBack={() => {
                setEditing({ from: 'button', field: undefined })
              }}
              onSubmit={(groups) => {
                apply(adding, groups)
              }}
            />
          ))}
      </Popover>

      {filters.map((filter) => {
        const field = fields[filter.field]
        const open = editing?.from === 'chip' && editing.field === filter.field
        return (
          <Popover
            key={filter.field}
            label={`Edit the ${field.name} filter`}
            open={open}
            onDismiss={close}
          >
            <FilterChip
              field={field}
              condition={filter.condition}
              open={open}
              onEdit={() => {
                setEditing(
                  open ? undefined : { from: 'chip', field: filter.field }
                )
              }}
              onRemove={() => {
                onChange(removeFilter(filters, filter.field))
                focusFilterButton()
              }}
            />
            {open && (
              <GroupPicker
                field={field}
                tasks={tasks}
                initial={filter.condition.groups}
                submitLabel="Apply"
                onBack={undefined}
                onSubmit={(groups) => {
                  apply(filter.field, groups)
                }}
              />
            )}
          </Popover>
        )
      })}

      {filters.length > 0 && (
        <ResetButton
          onReset={() => {
            onChange([])
            focusFilterButton()
          }}
        />
      )}
    </div>
  )
}

// Removes every filter. Also offered by the board when no task matches.
export function ResetButton({ onReset }: { onReset: () => void }) {
  return (
    <button
      type="button"
      onClick={onReset}
      className="h-7 rounded-lg px-2 text-[13px] text-system-blue hover:bg-fill-tertiary focus-visible:outline-2 focus-visible:outline-system-blue"
    >
      Reset
    </button>
  )
}

// Its trigger (the first child) and, while `open`, a panel under it with
// the rest. Escape or a press outside both dismisses it. When it closes
// with the focus inside it (or lost, its button gone), the focus goes back
// to the trigger's first button.
function Popover({
  label,
  open,
  onDismiss,
  children,
}: {
  // The panel's accessible name
  label: string
  open: boolean
  onDismiss: () => void
  children: [ReactNode, ReactNode]
}) {
  const wrapper = useRef<HTMLDivElement>(null)
  const [trigger, content] = children
  const dismiss = useRef(onDismiss)
  useEffect(() => {
    dismiss.current = onDismiss
  })

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        wrapper.current?.contains(event.target) !== true
      ) {
        dismiss.current()
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      dismiss.current()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    const element = wrapper.current
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
      const focused = document.activeElement
      if (
        focused === null ||
        focused === document.body ||
        element?.contains(focused) === true
      ) {
        element?.querySelector('button')?.focus()
      }
    }
  }, [open])

  return (
    <div ref={wrapper} className="relative min-w-0">
      {trigger}
      {open && (
        <div
          role="dialog"
          aria-label={label}
          className="absolute top-full left-0 z-20 mt-1.5 w-64 max-w-[calc(100vw-2rem)] rounded-xl bg-grouped-secondary p-1.5 text-[13px] shadow-lg ring-1 ring-separator dark:bg-grouped-tertiary"
        >
          {content}
        </div>
      )}
    </div>
  )
}

// Focuses the element marked `data-autofocus` in a popover step when it
// appears
function useAutoFocus<Element extends HTMLElement>() {
  const step = useRef<Element>(null)
  useEffect(() => {
    step.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus()
  }, [])
  return step
}

const itemClass =
  'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-label hover:bg-fill-tertiary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-system-blue'

// The first step from the Filter button: the fields with no filter yet
function FieldList<Id extends string>({
  ids,
  fields,
  onPick,
}: {
  ids: readonly Id[]
  fields: FilterFields<Id>
  onPick: (field: Id) => void
}) {
  const step = useAutoFocus<HTMLDivElement>()
  return (
    <div ref={step}>
      <p className="px-2.5 pt-1 pb-1.5 text-xs text-label-secondary">
        Filter by
      </p>
      <ul>
        {ids.map((id, index) => (
          <li key={id}>
            <button
              type="button"
              data-autofocus={index === 0 ? '' : undefined}
              onClick={() => {
                onPick(id)
              }}
              className={itemClass}
            >
              {fields[id].name}
              <Chevron direction="right" className="ml-auto size-3" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

// A field's groups to pick from (several), each with its mark, and the
// button that applies them, disabled until one is picked. From the Filter
// button, a back button returns to the fields.
function GroupPicker({
  field,
  tasks,
  initial,
  submitLabel,
  onBack,
  onSubmit,
}: {
  field: BoardField
  tasks: readonly ParsedProjectTask[]
  initial: readonly string[] | undefined
  submitLabel: string
  onBack: (() => void) | undefined
  onSubmit: (groups: readonly string[]) => void
}) {
  const step = useAutoFocus<HTMLFormElement>()
  const [picked, setPicked] = useState<ReadonlySet<string>>(
    () => new Set(initial)
  )
  const choices = filterChoices(field, tasks, initial ?? [])
  const toggle = (group: string) => {
    setPicked((current) => {
      const next = new Set(current)
      if (!next.delete(group)) next.add(group)
      return next
    })
  }

  return (
    <form
      ref={step}
      aria-label={`Filter by ${field.name}`}
      onSubmit={(event) => {
        event.preventDefault()
        if (picked.size > 0) onSubmit(inChoiceOrder(picked, choices))
      }}
    >
      {onBack === undefined ? (
        <p className="px-2.5 pt-1 pb-1.5 text-xs text-label-secondary">
          {field.name}
        </p>
      ) : (
        <button
          type="button"
          onClick={onBack}
          className="mb-0.5 flex items-center gap-1 rounded-lg px-1.5 py-1 text-xs text-label-secondary hover:bg-fill-tertiary focus-visible:outline-2 focus-visible:outline-system-blue"
        >
          <Chevron direction="left" className="size-3" />
          {field.name}
        </button>
      )}
      {choices.length === 0 ? (
        <p className="px-2.5 py-1.5 text-label-secondary">No values</p>
      ) : (
        <ul className="max-h-72 overflow-y-auto">
          {choices.map((group, index) => (
            <li key={group}>
              <label className={itemClass}>
                <input
                  type="checkbox"
                  data-autofocus={index === 0 ? '' : undefined}
                  checked={picked.has(group)}
                  onChange={() => {
                    toggle(group)
                  }}
                  className="size-3.5 shrink-0 accent-system-blue"
                />
                <Mark mark={field.mark?.(group)} small />
                <span className="truncate">{field.label(group)}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-1 flex justify-end border-t border-separator px-1 pt-1.5">
        <button
          type="submit"
          disabled={picked.size === 0}
          className="rounded-lg bg-fill-tertiary px-3 py-1 font-medium text-system-blue hover:bg-fill focus-visible:outline-2 focus-visible:outline-system-blue disabled:text-label-tertiary disabled:hover:bg-fill-tertiary"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  )
}

// A filter as a chip: its field's name and what it keeps (cut with an
// ellipsis; the tooltip has it all), a click edits it, and the X removes
// it
function FilterChip({
  field,
  condition,
  open,
  onEdit,
  onRemove,
}: {
  field: BoardField
  condition: FilterCondition
  open: boolean
  onEdit: () => void
  onRemove: () => void
}) {
  const text = `${field.name}: ${describeCondition(field, condition)}`
  return (
    <div className="flex h-7 max-w-80 items-center rounded-full bg-fill-tertiary text-[13px]">
      <button
        type="button"
        title={text}
        aria-label={`${text}. Edit the filter`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={onEdit}
        className="flex h-full min-w-0 items-center gap-1 rounded-l-full pr-1 pl-3 hover:bg-fill-tertiary focus-visible:outline-2 focus-visible:outline-system-blue"
      >
        <span className="shrink-0 text-label-secondary">{field.name}:</span>
        <span className="truncate text-label">
          <ConditionText field={field} condition={condition} />
        </span>
      </button>
      <button
        type="button"
        aria-label={`Remove the ${field.name} filter`}
        title={`Remove the ${field.name} filter`}
        onClick={onRemove}
        className="mr-1 shrink-0 rounded-full p-1 text-label-secondary hover:bg-fill focus-visible:outline-2 focus-visible:outline-system-blue"
      >
        <Xmark className="size-3" />
      </button>
    </div>
  )
}

// What a filter keeps, on its chip: the groups, each with its mark (the
// one kind of condition so far; another would get its own text here)
function ConditionText({
  field,
  condition,
}: {
  field: BoardField
  condition: FilterCondition
}) {
  return condition.groups.map((group, index) => (
    <span key={group}>
      {index > 0 && ', '}
      <span className="inline-flex items-center gap-1 align-middle">
        <Mark mark={field.mark?.(group)} small />
        {field.label(group)}
      </span>
    </span>
  ))
}
