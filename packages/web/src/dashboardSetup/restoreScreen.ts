import {
  BOARD_FIELD_IDS,
  DEFAULT_GROUPING,
  FILTER_FIELD_IDS,
  FILTER_FIELDS,
} from '@monorepo/web/src/boardFields'
import type { BoardFieldId, FilterFieldId } from '@monorepo/web/src/boardFields'
import type { BoardFilter } from '@monorepo/web/src/boardFilters'
import type { BoardGrouping } from '@monorepo/web/src/boardGrouping'
import type { BoardPaneState } from '@monorepo/web/src/boardLayout'
import { SUBTITLE_ITEM_IDS } from '@monorepo/web/src/cardSubtitle'
import type { SubtitleItemId } from '@monorepo/web/src/cardSubtitle'
import type {
  PaneLeafV3,
  ScreenV3,
} from '@monorepo/web/src/dashboardSetup/versions'
import type { GraphPaneState } from '@monorepo/web/src/graphPane'
import { clampZoom } from '@monorepo/web/src/graphZoom'
import type { PaneScreen } from '@monorepo/web/src/paneScreen'
import type { PaneContent } from '@monorepo/web/src/paneViews'

type StoredPane = PaneLeafV3['pane']
type StoredBoard = Extract<StoredPane, { view: 'board' }>['state']
type StoredGraph = Extract<StoredPane, { view: 'graph' }>['state']

const isBoardField = (id: string | null): id is BoardFieldId =>
  BOARD_FIELD_IDS.some((known) => known === id)

const isFilterField = (id: string): id is FilterFieldId =>
  FILTER_FIELD_IDS.some((known) => known === id)

const isSubtitleItem = (id: string): id is SubtitleItemId =>
  SUBTITLE_ITEM_IDS.some((known) => known === id)

// The chosen subtitle items that still exist, each once
function restoreSubtitle(subtitle: readonly string[]): SubtitleItemId[] {
  return [...new Set(subtitle)].filter(isSubtitleItem)
}

// The grouping, a field that's gone falling back to the start's. The
// sections' field is never the columns' (`chooseColumns`).
function restoreGrouping(
  grouping: StoredBoard['grouping']
): BoardGrouping<BoardFieldId> {
  const columns = isBoardField(grouping.columns)
    ? grouping.columns
    : DEFAULT_GROUPING.columns
  const sections =
    grouping.sections === null || isBoardField(grouping.sections)
      ? grouping.sections
      : DEFAULT_GROUPING.sections
  return { columns, sections: sections === columns ? null : sections }
}

// The filters on fields that still exist, one per field. A field with fixed
// groups keeps only those, and a filter left with no group is dropped. An
// open-ended group stays whether or not any task has it: it's harmless, and
// the filter's editor still lists it.
function restoreFilters(
  filters: StoredBoard['filters']
): BoardFilter<FilterFieldId>[] {
  const restored = new Map<FilterFieldId, BoardFilter<FilterFieldId>>()
  for (const { field, condition } of filters) {
    if (!isFilterField(field) || restored.has(field)) continue
    const definition = FILTER_FIELDS[field]
    const fixed: readonly string[] | undefined =
      'groups' in definition ? definition.groups : undefined
    const groups = condition.groups.filter(
      (group) => fixed === undefined || fixed.includes(group)
    )
    if (groups.length > 0) {
      restored.set(field, { field, condition: { ...condition, groups } })
    }
  }
  return [...restored.values()]
}

function restoreBoard(state: StoredBoard): BoardPaneState {
  return {
    grouping: restoreGrouping(state.grouping),
    layout: state.layout,
    subtitle: restoreSubtitle(state.subtitle),
    filters: restoreFilters(state.filters),
    closedColumns: state.closedColumns,
  }
}

function restoreGraph(state: StoredGraph): GraphPaneState {
  const entry = ({ root, pan }: StoredGraph['history']['back'][number]) => ({
    root,
    pan,
  })
  return {
    root: state.root,
    subtitle: restoreSubtitle(state.subtitle),
    blockers: state.blockers,
    pan: state.pan,
    zoom: clampZoom(state.zoom),
    history: {
      back: state.history.back.map(entry),
      forward: state.history.forward.map(entry),
    },
  }
}

function restorePane(pane: StoredPane): PaneContent {
  return pane.view === 'board'
    ? { view: 'board', state: restoreBoard(pane.state) }
    : { view: 'graph', state: restoreGraph(pane.state) }
}

// What a stored screen shows in this build: the pane screen's state, with
// the names that are gone (a board field, a subtitle item) dropped, so the
// page never meets them. The tasks and groups a setup names can be gone
// too, but the views handle those, as they come and go live.
export function restoreScreen(screen: ScreenV3): PaneScreen {
  return screen.kind === 'pane'
    ? { ...screen, pane: restorePane(screen.pane) }
    : {
        ...screen,
        first: restoreScreen(screen.first),
        second: restoreScreen(screen.second),
      }
}
