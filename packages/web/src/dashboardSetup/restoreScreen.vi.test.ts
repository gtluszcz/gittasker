import { describe, expect, it } from 'vitest'
import {
  BOARD_FIELD_IDS,
  DEFAULT_GROUPING,
} from '@monorepo/web/src/boardFields'
import { INITIAL_BOARD_PANE } from '@monorepo/web/src/boardLayout'
import type { BoardPaneState } from '@monorepo/web/src/boardLayout'
import { SUBTITLE_ITEM_IDS } from '@monorepo/web/src/cardSubtitle'
import { restoreScreen } from '@monorepo/web/src/dashboardSetup/restoreScreen'
import type { ScreenV3 } from '@monorepo/web/src/dashboardSetup/versions'
import { INITIAL_GRAPH_PANE } from '@monorepo/web/src/graphPane'
import type { GraphPaneState } from '@monorepo/web/src/graphPane'
import { MAX_ZOOM, MIN_ZOOM } from '@monorepo/web/src/graphZoom'

type StoredBoard = Partial<
  Omit<BoardPaneState, 'grouping' | 'subtitle' | 'filters'>
> & {
  grouping?: { columns: string; sections: string | null }
  subtitle?: string[]
  filters?: { field: string; groups: string[] }[]
}

// The board state restored from a stored board with `change`d settings
function restoredBoard({ filters = [], ...change }: StoredBoard) {
  const { closedColumns, ...initial } = INITIAL_BOARD_PANE
  const screen = {
    kind: 'pane',
    id: '1',
    pane: {
      view: 'board',
      state: {
        ...initial,
        subtitle: [...initial.subtitle],
        closedColumns: [...closedColumns],
        filters: filters.map(({ field, groups }) => ({
          field,
          condition: { kind: 'oneOf', groups },
        })),
        ...change,
      },
    },
  } as ScreenV3
  const restored = restoreScreen(screen)
  if (restored.kind !== 'pane' || restored.pane.view !== 'board') {
    throw new Error('Not a board')
  }
  return restored.pane.state
}

function restoredGraph(change: Partial<GraphPaneState>) {
  const screen = {
    kind: 'pane',
    id: '1',
    pane: { view: 'graph', state: { ...INITIAL_GRAPH_PANE, ...change } },
  } as ScreenV3
  const restored = restoreScreen(screen)
  if (restored.kind !== 'pane' || restored.pane.view !== 'graph') {
    throw new Error('Not a graph')
  }
  return restored.pane.state
}

describe('restoreScreen', () => {
  it('keeps every field and subtitle item there is', () => {
    for (const columns of BOARD_FIELD_IDS) {
      expect(
        restoredBoard({ grouping: { columns, sections: null } }).grouping
      ).toEqual({ columns, sections: null })
    }
    expect(
      restoredBoard({ subtitle: [...SUBTITLE_ITEM_IDS] }).subtitle
    ).toEqual(SUBTITLE_ITEM_IDS)
  })

  it('keeps the order subtitle items were stored in, each once, none gone', () => {
    expect(
      restoredBoard({ subtitle: ['status', 'gone', 'id', 'status'] }).subtitle
    ).toEqual(['status', 'id'])
  })

  it('falls back to the start for a grouping field that’s gone', () => {
    expect(
      restoredBoard({ grouping: { columns: 'gone', sections: 'type' } })
        .grouping
    ).toEqual({ columns: DEFAULT_GROUPING.columns, sections: 'type' })
    expect(
      restoredBoard({ grouping: { columns: 'type', sections: 'gone' } })
        .grouping
    ).toEqual({ columns: 'type', sections: DEFAULT_GROUPING.sections })
  })

  it('never groups columns and sections by one field', () => {
    expect(
      restoredBoard({
        grouping: { columns: 'gone', sections: DEFAULT_GROUPING.columns },
      }).grouping
    ).toEqual({ columns: DEFAULT_GROUPING.columns, sections: null })
    expect(
      restoredBoard({ grouping: { columns: 'day', sections: 'day' } }).grouping
    ).toEqual({ columns: 'day', sections: null })
  })

  it('drops filters on a field that’s gone, or a second one on a field', () => {
    expect(
      restoredBoard({
        filters: [
          { field: 'gone', groups: ['a'] },
          { field: 'tag', groups: ['one'] },
          { field: 'tag', groups: ['two'] },
        ],
      }).filters
    ).toEqual([{ field: 'tag', condition: { kind: 'oneOf', groups: ['one'] } }])
  })

  it('keeps a board saved with no filters as it was, and the Draft filter', () => {
    // Saved before new board panes started with "Draft: No"
    expect(restoredBoard({ filters: [] }).filters).toEqual([])
    expect(
      restoredBoard({
        filters: [
          { field: 'status', groups: ['to_do'] },
          { field: 'draft', groups: ['yes', 'gone'] },
        ],
      }).filters
    ).toEqual([
      { field: 'status', condition: { kind: 'oneOf', groups: ['to_do'] } },
      { field: 'draft', condition: { kind: 'oneOf', groups: ['yes'] } },
    ])
  })

  it('keeps only a fixed field’s groups, dropping a filter left with none', () => {
    expect(
      restoredBoard({
        filters: [
          { field: 'status', groups: ['to_do', 'gone'] },
          { field: 'type', groups: ['gone'] },
        ],
      }).filters
    ).toEqual([
      { field: 'status', condition: { kind: 'oneOf', groups: ['to_do'] } },
    ])
  })

  it('keeps an open-ended group no task has', () => {
    const filter = { field: 'tag', groups: ['a-tag-nobody-has'] }
    expect(restoredBoard({ filters: [filter] }).filters).toHaveLength(1)
  })

  it('keeps a closed column that’s gone: it only names a key', () => {
    expect(
      restoredBoard({ closedColumns: ['tag:gone'] }).closedColumns
    ).toEqual(['tag:gone'])
  })

  it('keeps a Graph root that’s gone: the view shows its empty state', () => {
    expect(restoredGraph({ root: 'gone' }).root).toBe('gone')
  })

  it('keeps the zoom in its range', () => {
    expect(restoredGraph({ zoom: 100 }).zoom).toBe(MAX_ZOOM)
    expect(restoredGraph({ zoom: 0 }).zoom).toBe(MIN_ZOOM)
    expect(restoredGraph({ zoom: 0.5 }).zoom).toBe(0.5)
  })
})
