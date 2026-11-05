import { describe, expect, it } from 'vitest'
import {
  closedIn,
  columnKey,
  toggleColumn,
} from '@monorepo/web/src/closedColumns'
import type { ClosedColumns } from '@monorepo/web/src/closedColumns'

const todo = columnKey('status', 'to_do')
const done = columnKey('status', 'finished')

// The keys closed in `projectId`, sorted
const closedList = (closed: ClosedColumns | undefined, projectId = 'p1') =>
  [...closedIn(closed, projectId)].sort()

describe('closed columns', () => {
  it('starts with every column open', () => {
    expect(closedList(undefined)).toEqual([])
  })

  it('closes a column with its chevron, and opens it again', () => {
    const closed = toggleColumn(undefined, 'p1', todo)
    expect(closedList(closed)).toEqual([todo])
    expect(closedList(toggleColumn(closed, 'p1', todo))).toEqual([])
  })

  it('keeps each column’s state apart', () => {
    let closed = toggleColumn(undefined, 'p1', todo)
    closed = toggleColumn(closed, 'p1', done)
    expect(closedList(closed)).toEqual([done, todo])
    closed = toggleColumn(closed, 'p1', todo)
    expect(closedList(closed)).toEqual([done])
  })

  it('keeps fields apart: the same group of another field is another column', () => {
    const closed = toggleColumn(undefined, 'p1', columnKey('tag', 'board'))
    expect(closedIn(closed, 'p1').has(columnKey('tag', 'board'))).toBe(true)
    expect(closedIn(closed, 'p1').has(columnKey('day', 'board'))).toBe(false)
  })

  it('keeps the state for the project it was set on only', () => {
    const closed = toggleColumn(undefined, 'p1', todo)
    // Another project starts with every column open…
    expect(closedList(closed, 'p2')).toEqual([])
    // …and closing a column there drops the first project's
    const elsewhere = toggleColumn(closed, 'p2', done)
    expect(closedList(elsewhere, 'p2')).toEqual([done])
    expect(closedList(elsewhere, 'p1')).toEqual([])
  })
})
