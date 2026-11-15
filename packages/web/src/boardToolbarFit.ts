// How the board's controls row (`components/BoardToolbar.tsx`) fits one
// line at any pane width: the steps it takes, from roomiest to most
// compact, and which one a width allows. Pure: the toolbar measures the
// controls (each in every form it can take) and the row, and this picks.

// The controls at the right end of the row, in their order. They're all in
// the row or all in the More (…) menu, never split between the two (the
// user's decision).
export const RIGHT_CONTROLS = [
  'columns',
  'sections',
  'layout',
  'subtitle',
] as const
export type RightControl = (typeof RIGHT_CONTROLS)[number]

// The space between two controls, and the least space between the
// filters (the row's start) and the controls at its end. The toolbar's
// gaps are these, in Tailwind classes (`gap-2`, `gap-3`).
export const CONTROL_GAP = 8
export const GROUP_GAP = 12

// The narrowest a filter chip is cut to (with an ellipsis) before the
// chips go into the Filter button. A chip that's narrower keeps its width.
export const CHIP_MIN_WIDTH = 140

// One step of the row:
// - `selectors`: Columns and Sections always show their icon; `full` also
//   shows their name ("▥ Columns: Status"), `compact` only the choice
//   ("▥ Status");
// - `chips`: the filters' chips (and Reset) after the Filter button,
//   `whole`, or `cut` short with an ellipsis where they don't fit (down
//   to `CHIP_MIN_WIDTH`), or `collapsed` into the Filter button, which
//   then shows how many filters there are;
// - `more`: whether `RIGHT_CONTROLS` are all in the More menu (the row
//   then shows only the More button on its right) or all in the row.
export type ToolbarStep = {
  selectors: 'full' | 'compact'
  chips: 'whole' | 'cut' | 'collapsed'
  more: boolean
}

// The controls' widths, in pixels, as drawn (each form measured on its
// own), and the row's
export type ToolbarWidths = {
  // The row's width
  available: number
  // The Filter button, as it is with the chips shown ("Filter") and with
  // them collapsed into it ("Filter · 2")
  filter: number
  filterCollapsed: number
  // Each filter's chip, at its natural width
  chips: readonly number[]
  // The Reset button; `undefined` while it isn't shown (the filters are
  // the ones the board starts with)
  reset: number | undefined
  columns: { full: number; compact: number }
  sections: { full: number; compact: number }
  layout: number
  subtitle: number
  // The More button
  more: number
}

// The roomiest step: everything as it is in a wide pane
export const ROOMIEST_STEP: ToolbarStep = {
  selectors: 'full',
  chips: 'whole',
  more: false,
}

// The most compact step: the Filter button with the chips in it, and More
const NARROWEST_STEP: ToolbarStep = {
  selectors: 'compact',
  chips: 'collapsed',
  more: true,
}

// The steps, roomiest first: the selectors lose their names and the chips
// may be cut short, then the chips go into the Filter button, then the
// controls at the right end all go into More. The last step always
// applies when nothing fits.
export const TOOLBAR_STEPS: readonly ToolbarStep[] = [
  ROOMIEST_STEP,
  { selectors: 'compact', chips: 'cut', more: false },
  { selectors: 'compact', chips: 'collapsed', more: false },
  NARROWEST_STEP,
]

// A row of controls' width: theirs plus a gap between each two (also
// used by the Graph's controls row, `graphToolbarFit.ts`)
export function rowOf(widths: readonly number[]): number {
  if (widths.length === 0) return 0
  return (
    widths.reduce((sum, width) => sum + width, 0) +
    CONTROL_GAP * (widths.length - 1)
  )
}

// The least width the row needs at `step`
export function stepWidth(step: ToolbarStep, widths: ToolbarWidths): number {
  const filters =
    step.chips === 'collapsed'
      ? [widths.filterCollapsed]
      : [
          widths.filter,
          ...widths.chips.map((chip) =>
            step.chips === 'cut' ? Math.min(chip, CHIP_MIN_WIDTH) : chip
          ),
          ...(widths.reset === undefined ? [] : [widths.reset]),
        ]
  const right = step.more
    ? [widths.more]
    : [
        widths.columns[step.selectors],
        widths.sections[step.selectors],
        widths.layout,
        widths.subtitle,
      ]
  return rowOf(filters) + GROUP_GAP + rowOf(right)
}

// Measured widths are fractions of a pixel, and the browser rounds when it
// lays the row out: a step that's this much too wide still fits
export const TOLERANCE = 0.5

// The roomiest step that fits the row's width (the last one if none does)
export function fitToolbar(widths: ToolbarWidths): ToolbarStep {
  const fitting = TOOLBAR_STEPS.find(
    (step) => stepWidth(step, widths) <= widths.available + TOLERANCE
  )
  return fitting ?? NARROWEST_STEP
}
