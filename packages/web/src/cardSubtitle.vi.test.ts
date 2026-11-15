import { describe, expect, it } from 'vitest'
import type { TaskContentDto } from '@monorepo/server/src/messages'
import {
  cardSubtitle,
  DEFAULT_SUBTITLE,
  SUBTITLE_ITEM_IDS,
} from '@monorepo/web/src/cardSubtitle'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'

// Which items a task's card shows: the chosen ones the task has a value
// for, in the items' order, split into the start and the end

function task(fields: Partial<TaskContentDto> = {}): ParsedProjectTask {
  const content: TaskContentDto = {
    title: 'A task',
    version: 8,
    type: 'fix',
    status: 'in_progress',
    updatedAt: '2026-10-25T09:59:31.862Z',
    createdAt: '2026-10-24T16:03:51.408Z',
    tags: [],
    blockedBy: [],
    summary: '',
    areas: [],
    related: [],
    pr: null,
    description: '',
    ...fields,
  }
  return {
    task: {
      id: 'W0sOFkLWlZpslcEl8bIyU',
      path: 'tasks/W0sOFkLWlZpslcEl8bIyU.md',
      content: { ok: true, value: content },
    },
    source: { kind: 'worktree', path: '/repo/.claude/worktrees/agent-1' },
    draft: false,
    content,
  }
}

describe('SUBTITLE_ITEMS', () => {
  it('lists the items in the order a card shows them', () => {
    expect(SUBTITLE_ITEM_IDS).toEqual([
      'type',
      'id',
      'status',
      'created',
      'updated',
      'pr',
      'tags',
      'areas',
      'worktree',
    ])
  })

  it('starts with the subtitle cards had before it could be chosen', () => {
    // Tags are off to start with
    expect(DEFAULT_SUBTITLE).toEqual(['type', 'id', 'worktree'])
  })
})

describe('cardSubtitle', () => {
  it('shows the default items: type and id, then the worktree at the end', () => {
    expect(cardSubtitle(task(), DEFAULT_SUBTITLE)).toEqual({
      start: [
        { id: 'type', value: 'fix' },
        { id: 'id', value: 'W0sOFkLWlZpslcEl8bIyU' },
      ],
      end: [
        {
          id: 'worktree',
          value: { kind: 'worktree', path: '/repo/.claude/worktrees/agent-1' },
        },
      ],
    })
  })

  it("shows every item a task has a value for, in the items' order", () => {
    const shown = cardSubtitle(
      task({ pr: 16, tags: ['statistics', 'board'], areas: ['web', 'server'] }),
      [
        'worktree',
        'areas',
        'tags',
        'pr',
        'updated',
        'created',
        'status',
        'id',
        'type',
      ]
    )
    expect(shown).toEqual({
      start: [
        { id: 'type', value: 'fix' },
        { id: 'id', value: 'W0sOFkLWlZpslcEl8bIyU' },
        { id: 'status', value: 'in_progress' },
        { id: 'created', value: '2026-10-24T16:03:51.408Z' },
        { id: 'updated', value: '2026-10-25T09:59:31.862Z' },
        { id: 'pr', value: 16 },
        { id: 'tags', value: ['statistics', 'board'] },
        { id: 'areas', value: ['web', 'server'] },
      ],
      end: [
        {
          id: 'worktree',
          value: { kind: 'worktree', path: '/repo/.claude/worktrees/agent-1' },
        },
      ],
    })
  })

  it('leaves out the items a task has no value for', () => {
    expect(
      cardSubtitle(task(), ['status', 'pr', 'tags', 'areas', 'worktree'])
    ).toEqual({
      start: [{ id: 'status', value: 'in_progress' }],
      end: [
        {
          id: 'worktree',
          value: { kind: 'worktree', path: '/repo/.claude/worktrees/agent-1' },
        },
      ],
    })
  })

  it('has no end when the worktree is off', () => {
    expect(cardSubtitle(task({ pr: 3 }), ['pr'])).toEqual({
      start: [{ id: 'pr', value: 3 }],
      end: [],
    })
  })

  it('has only an end when only the worktree is on', () => {
    expect(cardSubtitle(task(), ['worktree'])).toEqual({
      start: [],
      end: [
        {
          id: 'worktree',
          value: { kind: 'worktree', path: '/repo/.claude/worktrees/agent-1' },
        },
      ],
    })
  })

  it('is nothing when no item is on', () => {
    expect(cardSubtitle(task(), [])).toBeUndefined()
  })

  it('is nothing when no chosen item has a value', () => {
    expect(cardSubtitle(task(), ['pr', 'tags', 'areas'])).toBeUndefined()
  })
})
