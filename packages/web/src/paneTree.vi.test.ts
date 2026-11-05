import { describe, expect, it } from 'vitest'
import {
  canSplit,
  closePane,
  layoutPanes,
  minSize,
  nudgeRatio,
  paneLeaves,
  ratioAt,
  resizeSplit,
  singlePane,
  splitPane,
  updatePane,
} from '@monorepo/web/src/paneTree'
import type { PaneNode, PaneSizes } from '@monorepo/web/src/paneTree'

// The pane screen's tree: splitting, closing, resizing, and the layout
// with minimum sizes

const sizes: PaneSizes = { minWidth: 100, minHeight: 50, divider: 10 }

const ids = (tree: PaneNode<string>) => paneLeaves(tree).map((leaf) => leaf.id)
const contents = (tree: PaneNode<string>) =>
  paneLeaves(tree).map((leaf) => leaf.pane)

// a | (b over c), each split at its middle
function threePanes() {
  const one = singlePane('a')
  const two = splitPane(one, '1', 'row').tree
  const three = splitPane(
    updatePane(two, '3', () => 'b'),
    '3',
    'column'
  )
  return updatePane(three.tree, '5', () => 'c')
}

describe('splitPane', () => {
  it('splits a pane into two halves, the new one a copy after it', () => {
    const { tree, newPaneId } = splitPane(singlePane('a'), '1', 'row')
    expect(newPaneId).toBe('3')
    expect(tree).toEqual({
      kind: 'split',
      id: '2',
      direction: 'row',
      ratio: 0.5,
      first: { kind: 'pane', id: '1', pane: 'a' },
      second: { kind: 'pane', id: '3', pane: 'a' },
    })
  })

  it('splits nested panes, in both directions, with fresh ids', () => {
    const tree = threePanes()
    expect(ids(tree)).toEqual(['1', '3', '5'])
    expect(contents(tree)).toEqual(['a', 'b', 'c'])
    expect(tree.kind === 'split' && tree.second).toMatchObject({
      kind: 'split',
      id: '4',
      direction: 'column',
    })
  })

  it('leaves the other nodes as they were', () => {
    const tree = threePanes()
    const { tree: next } = splitPane(tree, '5', 'row')
    expect(next.kind === 'split' && next.first).toBe(
      tree.kind === 'split' && tree.first
    )
  })

  it('changes nothing for an unknown pane or a split', () => {
    const tree = threePanes()
    expect(splitPane(tree, '9', 'row')).toEqual({ tree, newPaneId: undefined })
    expect(splitPane(tree, '2', 'row').tree).toBe(tree)
  })
})

describe('closePane', () => {
  it('gives the space to the pane next to it', () => {
    const { tree, heir } = closePane(
      splitPane(singlePane('a'), '1', 'row').tree,
      '3'
    )
    expect(tree).toEqual({ kind: 'pane', id: '1', pane: 'a' })
    expect(heir).toBe('1')
  })

  it('gives it to a whole split, the heir being its nearest pane', () => {
    // a | (b over c): closing a, (b over c) takes the screen
    const closedFirst = closePane(threePanes(), '1')
    expect(ids(closedFirst.tree)).toEqual(['3', '5'])
    expect(closedFirst.tree).toMatchObject({ id: '4', direction: 'column' })
    expect(closedFirst.heir).toBe('3')

    // (a over b) | c: closing c, the heir is b, the pane nearest to it
    const tree = splitPane(
      splitPane(singlePane('a'), '1', 'row').tree,
      '1',
      'column'
    )
    expect(closePane(tree.tree, '3').heir).toBe('5')
  })

  it('closes a nested pane, keeping the rest of the tree', () => {
    const tree = threePanes()
    const { tree: next, heir } = closePane(tree, '5')
    expect(ids(next)).toEqual(['1', '3'])
    expect(next).toMatchObject({ id: '2', direction: 'row', ratio: 0.5 })
    expect(heir).toBe('3')
  })

  it("doesn't close the last pane", () => {
    const tree = singlePane('a')
    expect(closePane(tree, '1')).toEqual({ tree, heir: undefined })
  })

  it('changes nothing for an unknown pane', () => {
    const tree = threePanes()
    expect(closePane(tree, '9').tree).toBe(tree)
  })
})

describe('resizeSplit', () => {
  it("sets a split's ratio, between 0 and 1", () => {
    const tree = threePanes()
    expect(resizeSplit(tree, '4', 0.3)).toMatchObject({
      ratio: 0.5,
      second: { ratio: 0.3 },
    })
    expect(resizeSplit(tree, '2', 2)).toMatchObject({ ratio: 1 })
    expect(resizeSplit(tree, '2', -1)).toMatchObject({ ratio: 0 })
  })

  it('returns the same tree when nothing changes', () => {
    const tree = threePanes()
    expect(resizeSplit(tree, '2', 0.5)).toBe(tree)
    expect(resizeSplit(tree, '1', 0.3)).toBe(tree)
  })
})

describe('updatePane', () => {
  it("changes one pane's content", () => {
    const tree = updatePane(threePanes(), '3', (pane) => pane + '!')
    expect(contents(tree)).toEqual(['a', 'b!', 'c'])
  })

  it('returns the same tree when the content is the same', () => {
    const tree = threePanes()
    expect(updatePane(tree, '3', (pane) => pane)).toBe(tree)
  })
})

describe('minSize', () => {
  it('adds up along the split, takes the largest across it', () => {
    // a | (b over c)
    const tree = threePanes()
    expect(minSize(tree, 'x', sizes)).toBe(210)
    expect(minSize(tree, 'y', sizes)).toBe(110)
  })
})

describe('layoutPanes', () => {
  const screen = { x: 0, y: 0, width: 1010, height: 510 }

  it('fills the screen with a single pane', () => {
    expect(layoutPanes(singlePane('a'), screen, sizes)).toEqual({
      panes: [{ id: '1', rect: screen }],
      dividers: [],
    })
  })

  it('places the panes and dividers at their ratios', () => {
    const tree = resizeSplit(threePanes(), '2', 0.3)
    const { panes, dividers } = layoutPanes(tree, screen, sizes)
    expect(panes).toEqual([
      { id: '1', rect: { x: 0, y: 0, width: 300, height: 510 } },
      { id: '3', rect: { x: 310, y: 0, width: 700, height: 250 } },
      { id: '5', rect: { x: 310, y: 260, width: 700, height: 250 } },
    ])
    expect(dividers).toEqual([
      {
        splitId: '2',
        direction: 'row',
        rect: { x: 300, y: 0, width: 10, height: 510 },
        firstPanes: ['1'],
        start: 0,
        available: 1000,
        ratio: 0.3,
        minRatio: 0.1,
        maxRatio: 0.9,
      },
      {
        splitId: '4',
        direction: 'column',
        rect: { x: 310, y: 250, width: 700, height: 10 },
        firstPanes: ['3'],
        start: 0,
        available: 500,
        ratio: 0.5,
        minRatio: 0.1,
        maxRatio: 0.9,
      },
    ])
  })

  it('keeps each side at least its minimum size', () => {
    const tree = resizeSplit(threePanes(), '2', 0.95)
    const { panes, dividers } = layoutPanes(tree, screen, sizes)
    expect(panes[0]?.rect.width).toBe(900)
    expect(panes[1]?.rect.width).toBe(100)
    expect(dividers[0]?.ratio).toBe(0.9)
  })

  it("counts a nested split's minimum on its side", () => {
    // (a | b) | c: the left side needs two panes and a divider
    const tree = resizeSplit(
      splitPane(splitPane(singlePane('a'), '1', 'row').tree, '1', 'row').tree,
      '2',
      0
    )
    const { dividers } = layoutPanes(tree, screen, sizes)
    // In reading order: the nested split's divider comes first
    expect(dividers.map((divider) => divider.splitId)).toEqual(['4', '2'])
    expect(dividers[1]).toMatchObject({ minRatio: 0.21, ratio: 0.21 })
  })

  it('shrinks the panes in proportion when the screen is too small', () => {
    // a | ((b | c) over d): the left needs 100, the right 210
    const tree = splitPane(
      splitPane(singlePane('a'), '1', 'row').tree,
      '3',
      'column'
    ).tree
    const nested = splitPane(tree, '3', 'row').tree
    const narrow = { x: 0, y: 0, width: 300, height: 300 }
    const { panes, dividers } = layoutPanes(nested, narrow, sizes)
    // 290 to share at 100 : 210, whatever the ratio
    expect(dividers[0]).toMatchObject({
      minRatio: 100 / 310,
      maxRatio: 100 / 310,
    })
    expect(panes[0]?.rect.width).toBe(94)
    expect(layoutPanes(resizeSplit(nested, '2', 0.9), narrow, sizes)).toEqual(
      layoutPanes(nested, narrow, sizes)
    )
    // Never past the screen
    for (const pane of panes) {
      expect(pane.rect.x + pane.rect.width).toBeLessThanOrEqual(300)
      expect(pane.rect.width).toBeGreaterThanOrEqual(0)
    }
  })

  it('lays out a screen offset from the origin', () => {
    const tree = splitPane(singlePane('a'), '1', 'column').tree
    const { panes } = layoutPanes(
      tree,
      { x: 20, y: 40, width: 200, height: 110 },
      sizes
    )
    expect(panes).toEqual([
      { id: '1', rect: { x: 20, y: 40, width: 200, height: 50 } },
      { id: '3', rect: { x: 20, y: 100, width: 200, height: 50 } },
    ])
  })
})

describe('ratioAt and nudgeRatio', () => {
  const screen = { x: 0, y: 0, width: 1010, height: 510 }
  const divider = () => {
    const tree = splitPane(singlePane('a'), '1', 'row').tree
    const found = layoutPanes(tree, screen, sizes).dividers[0]
    if (found === undefined) throw new Error('no divider')
    return found
  }

  it("follows the pointer with the divider's middle", () => {
    expect(ratioAt(divider(), 255, sizes)).toBe(0.25)
  })

  it('stops at the minimum sizes', () => {
    expect(ratioAt(divider(), 20, sizes)).toBe(0.1)
    expect(ratioAt(divider(), 1000, sizes)).toBe(0.9)
  })

  it('moves by pixels, within the bounds', () => {
    expect(nudgeRatio(divider(), 100)).toBe(0.6)
    expect(nudgeRatio(divider(), -1000)).toBe(0.1)
  })
})

describe('canSplit', () => {
  it('needs room for two minimum panes and a divider', () => {
    const rect = { x: 0, y: 0, width: 210, height: 109 }
    expect(canSplit(rect, 'row', sizes)).toBe(true)
    expect(canSplit({ ...rect, width: 209 }, 'row', sizes)).toBe(false)
    expect(canSplit(rect, 'column', sizes)).toBe(false)
    expect(canSplit({ ...rect, height: 110 }, 'column', sizes)).toBe(true)
  })
})
