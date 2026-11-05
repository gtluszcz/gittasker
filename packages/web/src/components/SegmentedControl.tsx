import { useId } from 'react'
import type { ReactNode } from 'react'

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

// An Apple-style segmented control. Native radio buttons (visually hidden)
// give it the keyboard behavior: Tab to the group, arrow keys to change.
// `small`: smaller text and segments, for the slim top bar.
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  size = 'regular',
}: {
  label: string
  options: readonly SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
  size?: 'regular' | 'small'
}) {
  const small = size === 'small'
  const name = useId()
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`flex rounded-lg bg-fill p-0.5 ${small ? 'text-xs' : 'text-[13px]'}`}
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
          // `min-h-[1.5em]`: as tall as a text segment's line, so icon
          // segments are the same height as text ones
          className={`relative flex min-h-[1.5em] cursor-default items-center rounded-[7px] text-label ${small ? 'py-0' : 'py-0.5'} select-none has-checked:bg-grouped-secondary has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-system-blue has-disabled:text-label-tertiary dark:has-checked:bg-system-gray/60 ${small ? 'px-2' : option.icon === undefined ? 'px-3' : 'px-2.5'}`}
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
