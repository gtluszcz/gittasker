import { describe, expect, it } from 'vitest'
import { columnKey, toggleColumn } from '@monorepo/web/src/closedColumns'

const todo = columnKey('status', 'to_do')
const done = columnKey('status', 'finished')

describe('closed columns', () => {
  it('closes a column with its chevron, and opens it again', () => {
    const closed = toggleColumn([], todo)
    expect(closed).toEqual([todo])
    expect(toggleColumn(closed, todo)).toEqual([])
  })

  it('keeps each column’s state apart', () => {
    let closed = toggleColumn([], todo)
    closed = toggleColumn(closed, done)
    expect(closed).toEqual([todo, done])
    closed = toggleColumn(closed, todo)
    expect(closed).toEqual([done])
  })

  it('keeps fields apart: the same group of another field is another column', () => {
    expect(columnKey('tag', 'board')).not.toBe(columnKey('day', 'board'))
  })
})
