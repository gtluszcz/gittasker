import { useEffect, useRef, useState } from 'react'
import {
  describeCondition,
  filterChoices,
  inChoiceOrder,
  removeFilter,
  sameFilters,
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
import { CONTROL_ICON, CONTROL_SIZE } from '@monorepo/web/src/controls'
import { Mark } from '@monorepo/web/src/components/Mark'
import {
  Popover,
  popoverItemClass,
  popoverTriggerClass,
} from '@monorepo/web/src/components/Popover'
import type { ToolbarStep } from '@monorepo/web/src/boardToolbarFit'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'

// What the popover is open for: the Filter button (its first step, then
// a field's values: a new filter's, or, with the chips collapsed into the
// button, an existing one's), or a chip (its filter's values)
type Editing<Id extends string> =
  | { from: 'button'; field: Id | undefined }
  | { from: 'chip'; field: Id }

// The board's filters, at the left end of the toolbar: the Filter button,
// a chip per filter, then Reset (back to `start`, the filters the board
// starts with; only while the filters differ from them). The toolbar keeps
// them on its one line (`boardToolbarFit.ts`): the chips can be `cut`
// short (each down to its `chipMinWidths`), or `collapsed` into the Filter
// button, which then shows how many filters there are and lists them,
// each editable and removable as a chip, with Reset, before the fields
// to add one. Knows no field: it offers `fieldIds` (one filter each), and
// shows everything through the fields' own `name`, `label` and `mark`.
export function BoardFilters<Id extends string>({
  fields,
  fieldIds,
  tasks,
  filters,
  start,
  onChange,
  chips,
  chipMinWidths,
}: {
  fields: FilterFields<Id>
  // The fields offered, in this order
  fieldIds: readonly Id[]
  // All the board's tasks, unfiltered: an open-ended field's values are
  // picked from theirs
  tasks: readonly ParsedProjectTask[]
  filters: readonly BoardFilter<Id>[]
  // The filters Reset goes back to
  start: readonly BoardFilter<Id>[]
  onChange: (filters: readonly BoardFilter<Id>[]) => void
  chips: ToolbarStep['chips']
  // The least width of each filter's chip, in pixels, when they're `cut`
  chipMinWidths: readonly number[]
}) {
  const [editing, setEditing] = useState<Editing<Id> | undefined>(undefined)
  const filterButton = useRef<HTMLButtonElement>(null)
  const collapsed = chips === 'collapsed'
  // A chip being edited went into the Filter button: its panel is gone
  if (collapsed && editing?.from === 'chip') setEditing(undefined)
  const addable = unfilteredFields(fieldIds, filters)
  const canReset = !sameFilters(filters, start)
  // With the chips in it, the button also opens them
  const disabled = addable.length === 0 && !(collapsed && filters.length > 0)
  // The field picked in the Filter button's panel, if any
  const picked = editing?.from === 'button' ? editing.field : undefined
  const pickedFilter = filters.find((filter) => filter.field === picked)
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
  const pick = (field: Id | undefined) => {
    setEditing({ from: 'button', field })
  }

  return (
    <div className="flex min-w-0 items-center gap-2">
      <Popover
        label={collapsed ? 'Filters' : 'Add a filter'}
        open={editing?.from === 'button'}
        onDismiss={close}
        className="shrink-0"
      >
        <button
          ref={filterButton}
          type="button"
          disabled={disabled}
          title={disabled ? 'Every field has a filter' : undefined}
          aria-label={
            collapsed && filters.length > 0
              ? `Filter, ${String(filters.length)} set`
              : undefined
          }
          aria-haspopup="dialog"
          aria-expanded={editing?.from === 'button'}
          onClick={() => {
            setEditing(
              editing?.from === 'button'
                ? undefined
                : { from: 'button', field: undefined }
            )
          }}
          className={popoverTriggerClass}
        >
          <FilterButtonContent count={collapsed ? filters.length : 0} />
        </button>
        {editing?.from === 'button' &&
          (picked === undefined ? (
            collapsed ? (
              <FilterOverview
                // Starts over (and focuses its first control) when a
                // filter goes, as the one focused is gone
                key={`overview-${String(filters.length)}`}
                filters={filters}
                canReset={canReset}
                fields={fields}
                addable={addable}
                onEdit={pick}
                onRemove={(field) => {
                  onChange(removeFilter(filters, field))
                }}
                onReset={() => {
                  onChange(start)
                }}
              />
            ) : (
              <FieldList
                key="fields"
                ids={addable}
                fields={fields}
                onPick={pick}
              />
            )
          ) : (
            <GroupPicker
              key={picked}
              field={fields[picked]}
              tasks={tasks}
              initial={pickedFilter?.condition.groups ?? []}
              submitLabel={pickedFilter === undefined ? 'Add' : 'Apply'}
              onBack={() => {
                pick(undefined)
              }}
              onSubmit={(groups) => {
                apply(picked, groups)
              }}
            />
          ))}
      </Popover>

      {!collapsed &&
        filters.map((filter, index) => {
          const field = fields[filter.field]
          const open =
            editing?.from === 'chip' && editing.field === filter.field
          const minWidth = chips === 'cut' ? chipMinWidths[index] : undefined
          return (
            // Cut short no further than `chipMinWidths`
            <div
              key={filter.field}
              style={{ minWidth }}
              className="flex min-w-0"
            >
              <Popover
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
            </div>
          )
        })}

      {!collapsed && canReset && (
        <ResetButton
          onReset={() => {
            onChange(start)
            focusFilterButton()
          }}
        />
      )}
    </div>
  )
}

// The Filter button's content: the filter symbol and its name, and, with
// the chips collapsed into it, how many filters there are ("Filter · 2").
// The toolbar measures it in both forms.
export function FilterButtonContent({ count }: { count: number }) {
  return (
    <>
      <LineHorizontal3Decrease className={CONTROL_ICON} />
      Filter
      {count > 0 && <span className="text-label-secondary">· {count}</span>}
    </>
  )
}

// The Filter button's first step with the chips collapsed into it: the
// filters as chips (a click edits one, its X removes it) and Reset (while
// they aren't the ones the board starts with), then the fields with no
// filter yet
function FilterOverview<Id extends string>({
  filters,
  canReset,
  fields,
  addable,
  onEdit,
  onRemove,
  onReset,
}: {
  filters: readonly BoardFilter<Id>[]
  canReset: boolean
  fields: FilterFields<Id>
  addable: readonly Id[]
  onEdit: (field: Id) => void
  onRemove: (field: Id) => void
  onReset: () => void
}) {
  const step = useAutoFocus<HTMLDivElement>()
  return (
    <div ref={step}>
      {filters.length > 0 && (
        <>
          <p className="px-2.5 pt-1 pb-1.5 text-xs text-label-secondary">
            Filters
          </p>
          <ul className="flex flex-col items-start gap-1 px-1.5">
            {filters.map((filter, index) => (
              <li key={filter.field} className="flex max-w-full min-w-0">
                <FilterChip
                  field={fields[filter.field]}
                  condition={filter.condition}
                  open={false}
                  autoFocus={index === 0}
                  onEdit={() => {
                    onEdit(filter.field)
                  }}
                  onRemove={() => {
                    onRemove(filter.field)
                  }}
                />
              </li>
            ))}
          </ul>
        </>
      )}
      {canReset && (
        <div className="mt-1 px-1">
          <ResetButton onReset={onReset} />
        </div>
      )}
      {addable.length > 0 && (
        <div
          className={
            filters.length > 0 || canReset
              ? 'mt-1.5 border-t border-separator pt-1'
              : undefined
          }
        >
          <FieldList
            ids={addable}
            fields={fields}
            autoFocus={filters.length === 0 && !canReset}
            onPick={onEdit}
          />
        </div>
      )}
    </div>
  )
}

// Back to the filters the board starts with. Also offered by the board
// when no task matches,
// and by the Graph's Blockers panel (back to the start depths; `disabled`
// while they're the start)
export function ResetButton({
  onReset,
  disabled = false,
}: {
  onReset: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onReset}
      className={`${CONTROL_SIZE} shrink-0 rounded-md px-1.5 text-system-blue hover:bg-fill-tertiary focus-visible:outline-2 focus-visible:outline-system-blue disabled:text-label-tertiary disabled:hover:bg-transparent`}
    >
      Reset
    </button>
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

// The first step from the Filter button: the fields with no filter yet
function FieldList<Id extends string>({
  ids,
  fields,
  autoFocus = true,
  onPick,
}: {
  ids: readonly Id[]
  fields: FilterFields<Id>
  // Whether its first field takes the focus when it appears (not under
  // the filters, whose first chip takes it)
  autoFocus?: boolean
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
              data-autofocus={autoFocus && index === 0 ? '' : undefined}
              onClick={() => {
                onPick(id)
              }}
              className={popoverItemClass}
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
              <label className={popoverItemClass}>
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
// it. The toolbar measures it too.
export function FilterChip({
  field,
  condition,
  open,
  autoFocus = false,
  onEdit,
  onRemove,
}: {
  field: BoardField
  condition: FilterCondition
  open: boolean
  // Whether it takes the focus when a popover step shows it
  autoFocus?: boolean
  onEdit: () => void
  onRemove: () => void
}) {
  const text = `${field.name}: ${describeCondition(field, condition)}`
  return (
    <div
      className={`flex ${CONTROL_SIZE} max-w-80 min-w-0 items-center rounded-full bg-fill-tertiary`}
    >
      <button
        type="button"
        title={text}
        aria-label={`${text}. Edit the filter`}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-autofocus={autoFocus ? '' : undefined}
        onClick={onEdit}
        className="flex h-full min-w-0 items-center gap-1 rounded-l-full pr-1.5 pl-2 hover:bg-fill-tertiary focus-visible:outline-2 focus-visible:outline-system-blue"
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
        className="mr-0.5 shrink-0 rounded-full p-0.5 text-label-secondary hover:bg-fill focus-visible:outline-2 focus-visible:outline-system-blue"
      >
        <Xmark className="size-3" />
      </button>
    </div>
  )
}

// What a filter keeps, on its chip: the groups, each with its mark (the
// one kind of condition so far; another would get its own text here). A
// gap wider than the one between a mark and its label separates the
// groups; a group with no mark (e.g. a day) gets a comma and a smaller gap
// before it instead. Inline text, not a flex row, so a long list is cut
// mid-label with the ellipsis rather than dropping its last group whole.
function ConditionText({
  field,
  condition,
}: {
  field: BoardField
  condition: FilterCondition
}) {
  const marks = condition.groups.map((group) => field.mark?.(group))
  return condition.groups.map((group, index) => {
    const mark = marks[index]
    const comma = index + 1 < marks.length && marks[index + 1] === undefined
    return (
      <span
        key={group}
        className={
          index === 0 ? undefined : mark === undefined ? 'ml-1.5' : 'ml-2.5'
        }
      >
        {mark !== undefined && (
          <span className="mr-1.5 inline-flex align-middle">
            <Mark mark={mark} small />
          </span>
        )}
        {field.label(group)}
        {comma && ','}
      </span>
    )
  })
}
