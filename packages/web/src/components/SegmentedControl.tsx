import { useId } from 'react'
import type { ReactNode } from 'react'
import { CONTROL_SIZE } from '@monorepo/web/src/controls'

export type SegmentedOption<T extends string> = {
  value: T
  // The segment's accessible name; shown as text unless there's an icon
  label: string
  // Shown instead of the label (which then is the tooltip and the name for
  // screen readers)
  icon?: ReactNode
  // Shown dimmed, and can't be chosen (`disabledTitle` says why)
  disabled?: boolean
  disabledTitle?: string
}

// An Apple-style segmented control, of the controls' one size
// (`controls.ts`; icons are `CONTROL_ICON`). Native radio buttons
// (visually hidden) give it the keyboard behavior: Tab to the group, arrow
// keys to change.
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
}) {
  const name = useId()
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`flex ${CONTROL_SIZE} rounded-md bg-fill p-0.5`}
    >
      {options.map((option) => (
        <label
          key={option.value}
          title={
            option.disabled === true
              ? option.disabledTitle
              : option.icon === undefined
                ? undefined
                : option.label
          }
          className={`relative flex cursor-default items-center rounded-[5px] text-label select-none has-checked:bg-grouped-secondary has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-system-blue has-disabled:text-label-tertiary dark:has-checked:bg-system-gray/60 ${option.icon === undefined ? 'px-2' : 'px-1.5'}`}
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            disabled={option.disabled}
            onChange={() => {
              onChange(option.value)
            }}
            className="sr-only"
          />
          {option.icon === undefined ? (
            option.label
          ) : (
            <>
              {option.icon}
              <span className="sr-only">{option.label}</span>
            </>
          )}
        </label>
      ))}
    </div>
  )
}
