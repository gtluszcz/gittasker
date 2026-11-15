import { describe, expect, it } from 'vitest'
import type { TaskDto } from '@monorepo/server/src/messages'
import { describeBlockers } from '@monorepo/web/src/blockers'
import type { BlockerLookup } from '@monorepo/web/src/blockers'
import type { ParsedProjectTask } from '@monorepo/web/src/projectSelectors'

// A task's blockers in the task dialog: each looked up on the whole board,
// whatever the filters show

function task(id: string): ParsedProjectTask {
  return {
    task: { id, path: `tasks/${id}.md` } as TaskDto,
    source: { kind: 'worktree', path: '/repo' },
    draft: false,
    content: {
      title: id,
      version: 8,
      status: 'finished',
      updatedAt: '2026-11-02T10:00:00.000Z',
      summary: '',
      areas: [],
      related: [],
      pr: null,
      type: 'feature',
      createdAt: '2026-11-01T10:00:00.000Z',
      tags: [],
      blockedBy: [],
      description: '',
    },
  }
}

const shownTask = task('shown')
const hiddenTask = task('hidden')
const lookup: BlockerLookup = {
  tasks: new Map([
    ['shown', shownTask],
    ['hidden', hiddenTask],
  ]),
  unreadable: new Set(['broken']),
  shown: new Set(['shown']),
}

describe('describeBlockers', () => {
  it('describes each blocker, in the blockedBy order', () => {
    expect(
      describeBlockers(['missing', 'hidden', 'broken', 'shown'], lookup)
    ).toEqual([
      { id: 'missing', kind: 'unknown' },
      { id: 'hidden', kind: 'task', task: hiddenTask, shown: false },
      { id: 'broken', kind: 'unreadable' },
      { id: 'shown', kind: 'task', task: shownTask, shown: true },
    ])
  })

  it('gives none for a task with no blockers', () => {
    expect(describeBlockers([], lookup)).toEqual([])
  })
})
