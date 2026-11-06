import { GROUP_GAP, rowOf, TOLERANCE } from '@monorepo/web/src/boardToolbarFit'

// How the Graph's controls row (`components/GraphToolbar.tsx`) fits one
// line at any pane width, like the board's (`boardToolbarFit.ts`): Back
// and Forward at its start never change; the root combobox takes the free space and shrinks first, down to
// `ROOT_MIN_WIDTH`; past that, the controls at the right end take more
// compact steps: first the Blockers button keeps only its icon, then the
// zoom controls fold into their level's menu. Pure: the row measures the controls (each in every form
// it can take) and its own width, and this picks. A new control in the
// row adds its widths here, and a form of its own to the steps if it has
// one.

// The narrowest the root combobox gets before the controls after it
// compact (it still shrinks below it when nothing more can compact)
export const ROOT_MIN_WIDTH = 128

// One step of the row: the Blockers button with its name ("Blockers · 2")
// or only its icon ("· 2"); the zoom controls whole (out, the level, in) or
// folded into the level's menu
export type GraphToolbarStep = {
  blockers: 'full' | 'icon'
  zoom: 'full' | 'folded'
}

// The controls' widths, in pixels, as drawn (each form measured on its
// own), and the row's
export type GraphToolbarWidths = {
  available: number
  // Back and Forward, at the start of the row in every step
  history: number
  blockers: { full: number; icon: number }
  zoom: { full: number; folded: number }
  // The eye button
  subtitle: number
}

export const ROOMIEST_GRAPH_STEP: GraphToolbarStep = {
  blockers: 'full',
  zoom: 'full',
}

// The steps, roomiest first. The last always applies when nothing fits.
export const GRAPH_TOOLBAR_STEPS: readonly GraphToolbarStep[] = [
  ROOMIEST_GRAPH_STEP,
  { blockers: 'icon', zoom: 'full' },
  { blockers: 'icon', zoom: 'folded' },
]

// The width the row needs at `step`, with the combobox at its minimum
export function graphStepWidth(
  step: GraphToolbarStep,
  widths: GraphToolbarWidths
): number {
  return (
    widths.history +
    GROUP_GAP +
    ROOT_MIN_WIDTH +
    GROUP_GAP +
    rowOf([
      widths.blockers[step.blockers],
      widths.zoom[step.zoom],
      widths.subtitle,
    ])
  )
}

// The roomiest step that fits the row's width (the last one if none does)
export function fitGraphToolbar(widths: GraphToolbarWidths): GraphToolbarStep {
  return (
    GRAPH_TOOLBAR_STEPS.find(
      (step) => graphStepWidth(step, widths) <= widths.available + TOLERANCE
    ) ??
    GRAPH_TOOLBAR_STEPS.at(-1) ??
    ROOMIEST_GRAPH_STEP
  )
}
