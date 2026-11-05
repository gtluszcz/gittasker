// How the board's controls row (`components/BoardToolbar.tsx`) fits one
// line at any pane width: the steps it takes, from roomiest to most
// compact, and which one a width allows. Pure: the toolbar measures the
// controls (each in every form it can take) and the row, and this picks.

// The controls at the right end of the row, in their order. Those that
// don't fit go into the More (…) menu from the right: the last one first.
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
// - `selectors`: `full` shows Columns and Sections with their names
//   ("Columns: Status"), `compact` with an icon instead ("▥ Status");
// - `chips`: the filters' chips (and Reset) after the Filter button,
//   `whole`, or `cut` short with an ellipsis where they don't fit (down
//   to `CHIP_MIN_WIDTH`), or `collapsed` into the Filter button, which
//   then shows how many filters there are;
// - `overflow`: how many of `RIGHT_CONTROLS`, from the end, are in the
//   More menu (0: no More button).
export type ToolbarStep = {
  selectors: 'full' | 'compact'
  chips: 'whole' | 'cut' | 'collapsed'
  overflow: number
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
  // The Reset button (only shown with filters)
  reset: number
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
  overflow: 0,
}

// The most compact step: every control it can in More
const NARROWEST_STEP: ToolbarStep = {
  selectors: 'compact',
  chips: 'collapsed',
  overflow: RIGHT_CONTROLS.length,
}

// The steps, roomiest first: the selectors lose their names, then the
// chips may be cut short, then they go into the Filter button, then the
// controls at the right end go into More, one by one from the end. The
// last step always applies when nothing fits.
export const TOOLBAR_STEPS: readonly ToolbarStep[] = [
  ROOMIEST_STEP,
  { selectors: 'compact', chips: 'cut', overflow: 0 },
  ...RIGHT_CONTROLS.map(
    (_, index): ToolbarStep => ({
      selectors: 'compact',
      chips: 'collapsed',
      overflow: index,
    })
  ),
  NARROWEST_STEP,
]

// The controls of `RIGHT_CONTROLS` shown in the row at a step, and those
// in the More menu, each in their order
export function splitRightControls(overflow: number): {
  shown: readonly RightControl[]
  more: readonly RightControl[]
} {
  const cut = Math.max(0, RIGHT_CONTROLS.length - overflow)
  return {
    shown: RIGHT_CONTROLS.slice(0, cut),
    more: RIGHT_CONTROLS.slice(cut),
  }
}

// A row of controls' width: theirs plus a gap between each two
function rowOf(widths: readonly number[]): number {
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
      : widths.chips.length === 0
        ? [widths.filter]
        : [
            widths.filter,
            ...widths.chips.map((chip) =>
              step.chips === 'cut' ? Math.min(chip, CHIP_MIN_WIDTH) : chip
            ),
            widths.reset,
          ]
  const { shown, more } = splitRightControls(step.overflow)
  const controlWidth = (control: RightControl): number => {
    switch (control) {
      case 'columns':
      case 'sections':
        return widths[control][step.selectors]
      case 'layout':
        return widths.layout
      case 'subtitle':
        return widths.subtitle
    }
  }
  const right = [
    ...shown.map(controlWidth),
    ...(more.length > 0 ? [widths.more] : []),
  ]
  return rowOf(filters) + GROUP_GAP + rowOf(right)
}

// Measured widths are fractions of a pixel, and the browser rounds when it
// lays the row out: a step that's this much too wide still fits
const TOLERANCE = 0.5

// The roomiest step that fits the row's width (the last one if none does)
export function fitToolbar(widths: ToolbarWidths): ToolbarStep {
  const fitting = TOOLBAR_STEPS.find(
    (step) => stepWidth(step, widths) <= widths.available + TOLERANCE
  )
  return fitting ?? NARROWEST_STEP
}

// Whether two steps are the same (so the row needn't change)
export function sameStep(a: ToolbarStep, b: ToolbarStep): boolean {
  return (
    a.selectors === b.selectors &&
    a.chips === b.chips &&
    a.overflow === b.overflow
  )
}
