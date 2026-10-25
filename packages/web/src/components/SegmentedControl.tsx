import { useId } from 'react'
import type { ReactNode } from 'react'

export type SegmentedOption<T extends string> = {
  value: T
  // The segment's accessible name; shown as text unless there's an icon
  label: string
  // Shown instead of the label (which then is the tooltip and the name for
  // screen readers)
  icon?: ReactNode
}

// An Apple-style segmented control. Native radio buttons (visually hidden)
// give it the keyboard behavior: Tab to the group, arrow keys to change.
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
      className="flex rounded-lg bg-fill p-0.5 text-[13px]"
    >
      {options.map((option) => (
        <label
          key={option.value}
          title={option.icon === undefined ? undefined : option.label}
          // `min-h-[1.5em]`: as tall as a text segment's line, so icon
          // segments are the same height as text ones
          className={`relative flex min-h-[1.5em] cursor-default items-center rounded-[7px] py-0.5 text-label select-none has-checked:bg-grouped-secondary has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-system-blue dark:has-checked:bg-system-gray/60 ${option.icon === undefined ? 'px-3' : 'px-2.5'}`}
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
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
