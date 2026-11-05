import { useLayoutEffect, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { flushSync } from 'react-dom'

// Measuring a controls row that must fit one line (the board's and the
// Graph's): every control is drawn in each form it can take in a hidden
// copy of the row (`Measures`, each form a `Measure`), and the row's
// width and theirs are read whenever one changes (`useControlWidths`), so
// the row can pick the form that fits before the browser paints.

// The widths a row needs, read with `read` from the row and its
// `Measures`. Read whenever the row or a measured control changes size (a
// divider dragged, the window resized, a font loaded) and whenever
// `content` (what the measured controls show) changes, before the browser
// paints, so the row never shows a form that doesn't fit. `undefined`
// until the first reading, also before the first paint. `read` must be the
// same function on every render (a module's).
export function useControlWidths<Widths>(
  row: RefObject<HTMLElement | null>,
  measures: RefObject<HTMLElement | null>,
  read: (row: HTMLElement, measures: HTMLElement) => Widths,
  content: readonly unknown[]
): Widths | undefined {
  const [widths, setWidths] = useState<Widths | undefined>(undefined)
  useLayoutEffect(() => {
    const rowElement = row.current
    const measuresElement = measures.current
    if (rowElement === null || measuresElement === null) return
    // A resize observer reports every element it starts observing, and
    // every change of size after that, before the browser paints
    const observer = new ResizeObserver(() => {
      const next = read(rowElement, measuresElement)
      // Otherwise React renders after the paint, showing the old form for
      // a frame
      // eslint-disable-next-line @eslint-react/dom/no-flush-sync
      flushSync(() => {
        setWidths((current) =>
          current !== undefined &&
          JSON.stringify(current) === JSON.stringify(next)
            ? current
            : next
        )
      })
    })
    observer.observe(rowElement)
    measuresElement.querySelectorAll('[data-measure]').forEach((element) => {
      observer.observe(element)
    })
    return () => {
      observer.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row, measures, read, ...content])
  return widths
}

// The widths of the `Measure`s named `name` in `measures`, in their order
export function measuredWidths(measures: HTMLElement, name: string): number[] {
  return Array.from(
    measures.querySelectorAll(`[data-measure="${name}"]`),
    (element) => element.getBoundingClientRect().width
  )
}

// The width of the first `Measure` named `name` (0 if there's none)
export function measuredWidth(measures: HTMLElement, name: string): number {
  return measuredWidths(measures, name)[0] ?? 0
}

// The hidden copy of a row, holding its `Measure`s: drawn as in the row,
// but invisible and inert, so nothing in it can be focused, clicked or
// heard. Put it inside the row's `relative` element.
export function Measures({
  ref,
  children,
}: {
  ref: RefObject<HTMLDivElement | null>
  children: ReactNode
}) {
  return (
    <div
      aria-hidden="true"
      inert
      className="pointer-events-none invisible absolute top-0 left-0 h-0 w-full overflow-hidden"
    >
      <div ref={ref} className="flex w-max items-start">
        {children}
      </div>
    </div>
  )
}

// One form of a control in `Measures`, measured as `name`
export function Measure({
  name,
  children,
}: {
  name: string
  children: ReactNode
}) {
  return (
    <div data-measure={name} className="flex">
      {children}
    </div>
  )
}
