import { describe, expect, it } from 'vitest'
import type {
  RemoteTaskDto,
  TaskDto,
  WorktreeDto,
} from '@monorepo/server/src/messages'
import {
  selectBoardTasks,
  selectFinalBranchTasks,
  selectProjectTasks,
} from '@monorepo/web/src/projectSelectors'
import type { ProjectState } from '@monorepo/web/src/projectStore'

const OLD = '2026-11-01T10:00:00.000Z'
const NEW = '2026-11-02T10:00:00.000Z'

function parsed(id: string, updatedAt: string, title = id): TaskDto {
  return {
    id,
    path: `tasks/${id}.md`,
    content: {
      ok: true,
      value: {
        title,
        version: 8,
        status: 'to_do',
        updatedAt,
        summary: '',
        areas: [],
        related: [],
        pr: null,
        type: 'feature',
        createdAt: OLD,
        tags: [],
        blockedBy: [],
        description: '',
      },
    },
  }
}

function broken(id: string, error = 'Missing frontmatter'): TaskDto {
  return { id, path: `tasks/${id}.md`, content: { ok: false, error } }
}

// A worktree on a task branch
function worktree(path: string, ...tasks: TaskDto[]): WorktreeDto {
  return { path, branch: 'tasks/x', tasks }
}

// A worktree on `branch` (`null`: a detached HEAD)
function worktreeOn(
  branch: string | null,
  path: string,
  ...tasks: TaskDto[]
): WorktreeDto {
  return { path, branch, tasks }
}

// The task's chosen copy on the remote, the server having seen a copy on
// the remote's final branch or not
function remote(
  branch: string,
  task: TaskDto,
  onFinalBranch = false
): RemoteTaskDto {
  return { branch, task, onFinalBranch }
}

function state(
  worktrees: WorktreeDto[],
  remoteTasks: RemoteTaskDto[] = [],
  finalBranch = 'main'
): ProjectState {
  return {
    project: { id: 'abc123', name: 'repo', githubUrl: null, finalBranch },
    worktrees,
    remoteTasks,
    fetch: null,
    status: 'open',
    error: undefined,
  }
}

// Each shown task as `id: where its copy is (its title or error)`
function shown(projectState: ProjectState): string[] {
  return selectProjectTasks(projectState).map(({ task, source }) => {
    const where = source.kind === 'worktree' ? source.path : source.branch
    const what = task.content.ok
      ? task.content.value.title
      : `Error: ${task.content.error}`
    return `${task.id}: ${where} (${what})`
  })
}

describe('selectProjectTasks', () => {
  describe('among worktrees', () => {
    it('shows each task once, its newest copy', () => {
      expect(
        shown(
          state([
            worktree('/repo', parsed('a', OLD, 'old'), parsed('b', NEW)),
            worktree('/repo-2', parsed('a', NEW, 'new')),
          ])
        )
      ).toEqual(['a: /repo-2 (new)', 'b: /repo (b)'])
    })

    it('shows a copy that can’t be parsed over any other', () => {
      expect(
        shown(
          state([
            worktree('/repo', parsed('a', NEW)),
            worktree('/repo-2', broken('a')),
          ])
        )
      ).toEqual(['a: /repo-2 (Error: Missing frontmatter)'])
    })

    it('takes the worktree path that sorts first on a tie', () => {
      const worktrees = [
        worktree('/repo-2', parsed('a', NEW, 'second')),
        worktree('/repo', parsed('a', NEW, 'first')),
      ]
      expect(shown(state(worktrees))).toEqual(['a: /repo (first)'])
      expect(shown(state([...worktrees].reverse()))).toEqual([
        'a: /repo (first)',
      ])
    })
  })

  describe('with copies on the remote', () => {
    it('shows a task that’s only on the remote, by its branch', () => {
      expect(
        shown(
          state(
            [worktree('/repo', parsed('a', OLD))],
            [remote('origin/tasks/b', parsed('b', NEW))]
          )
        )
      ).toEqual(['b: origin/tasks/b (b)', 'a: /repo (a)'])
    })

    it('shows the remote copy when it’s newer than every worktree copy', () => {
      expect(
        shown(
          state(
            [
              worktree('/repo', parsed('a', OLD, 'local')),
              worktree('/repo-2', parsed('a', OLD, 'local 2')),
            ],
            [remote('origin/tasks/a', parsed('a', NEW, 'teammate'))]
          )
        )
      ).toEqual(['a: origin/tasks/a (teammate)'])
    })

    it('shows the worktree copy when it’s newer', () => {
      expect(
        shown(
          state(
            [worktree('/repo', parsed('a', NEW, 'local'))],
            [remote('origin/main', parsed('a', OLD, 'pushed earlier'))]
          )
        )
      ).toEqual(['a: /repo (local)'])
    })

    it('shows the worktree copy on equal updatedAt', () => {
      expect(
        shown(
          state(
            [worktree('/repo', parsed('a', NEW, 'local'))],
            [remote('origin/main', parsed('a', NEW, 'the same on the remote'))]
          )
        )
      ).toEqual(['a: /repo (local)'])
    })

    it('compares the remote copy with the newest worktree copy, not any', () => {
      expect(
        shown(
          state(
            [
              worktree('/repo', parsed('a', OLD, 'stale checkout')),
              worktree('/repo-2', parsed('a', NEW, 'local')),
            ],
            [remote('origin/main', parsed('a', NEW, 'remote'))]
          )
        )
      ).toEqual(['a: /repo-2 (local)'])
    })

    it('keeps a worktree copy that can’t be parsed, whatever the remote has', () => {
      expect(
        shown(
          state(
            [
              worktree('/repo', parsed('a', OLD)),
              worktree('/repo-2', broken('a', 'Being edited')),
            ],
            [remote('origin/main', parsed('a', NEW))]
          )
        )
      ).toEqual(['a: /repo-2 (Error: Being edited)'])
    })

    it('never shows a remote copy that can’t be parsed for a task a worktree has', () => {
      expect(
        shown(
          state(
            [worktree('/repo', parsed('a', OLD, 'local'))],
            [remote('origin/main', broken('a'))]
          )
        )
      ).toEqual(['a: /repo (local)'])
      expect(
        shown(
          state(
            [worktree('/repo', broken('a', 'Local error'))],
            [remote('origin/main', broken('a', 'Remote error'))]
          )
        )
      ).toEqual(['a: /repo (Error: Local error)'])
    })

    it('shows a remote copy that can’t be parsed for a task no worktree has', () => {
      const projectState = state(
        [worktree('/repo', parsed('a', OLD))],
        [remote('origin/feature', broken('b', 'Missing title'))]
      )
      expect(shown(projectState)).toEqual([
        'b: origin/feature (Error: Missing title)',
        'a: /repo (a)',
      ])
      expect(selectBoardTasks(projectState).broken).toEqual([
        {
          task: broken('b', 'Missing title'),
          source: { kind: 'remote', branch: 'origin/feature' },
          draft: true,
          error: 'Missing title',
        },
      ])
    })

    it('shows the remote’s tasks with no worktree tasks at all', () => {
      expect(
        shown(
          state(
            [worktree('/repo')],
            [
              remote('origin/main', parsed('a', OLD)),
              remote('origin/main', parsed('b', NEW)),
            ]
          )
        )
      ).toEqual(['b: origin/main (b)', 'a: origin/main (a)'])
    })

    it('orders remote and worktree tasks together, newest first, then by id', () => {
      expect(
        shown(
          state(
            [worktree('/repo', parsed('c', NEW), parsed('a', OLD))],
            [
              remote('origin/x', parsed('b', NEW)),
              remote('origin/x', parsed('d', OLD)),
            ]
          )
        )
      ).toEqual([
        'b: origin/x (b)',
        'c: /repo (c)',
        'a: /repo (a)',
        'd: origin/x (d)',
      ])
    })
  })

  it('keeps its result until the worktrees or the remote tasks change', () => {
    const worktrees = [worktree('/repo', parsed('a', OLD))]
    const remoteTasks = [remote('origin/main', parsed('b', OLD))]
    const first = selectProjectTasks(state(worktrees, remoteTasks))
    expect(selectProjectTasks(state(worktrees, remoteTasks))).toBe(first)
    expect(selectProjectTasks(state(worktrees, [...remoteTasks]))).not.toBe(
      first
    )
  })
})

describe('selectFinalBranchTasks', () => {
  // The ids of the shown tasks that aren't drafts
  function notDrafts(projectState: ProjectState): string[] {
    return selectProjectTasks(projectState)
      .filter((task) => !task.draft)
      .map(({ task }) => task.id)
      .sort()
  }

  it('counts the tasks in a worktree on the final branch, pushed or not', () => {
    const projectState = state([
      worktreeOn('main', '/repo', parsed('a', OLD), parsed('b', OLD)),
      worktreeOn('tasks/c', '/repo/c', parsed('a', OLD), parsed('c', OLD)),
    ])
    expect([...selectFinalBranchTasks(projectState)].sort()).toEqual(['a', 'b'])
    expect(notDrafts(projectState)).toEqual(['a', 'b'])
  })

  it('counts the tasks on the remote’s final branch', () => {
    expect(
      notDrafts(
        state(
          [worktreeOn('tasks/c', '/repo/c', parsed('c', OLD))],
          [
            remote('origin/main', parsed('a', OLD), true),
            remote('origin/tasks/b', parsed('b', OLD)),
          ]
        )
      )
    ).toEqual(['a'])
  })

  it('leaves out a task that’s only on other branches', () => {
    expect(
      notDrafts(
        state(
          [worktreeOn('tasks/a', '/repo/a', parsed('a', NEW))],
          [remote('origin/tasks/a', parsed('a', OLD))]
        )
      )
    ).toEqual([])
  })

  it('never changes which copy is shown', () => {
    // The newest copy is on the task's branch; the final branch has an
    // older one
    const projectState = state([
      worktreeOn('main', '/repo', parsed('a', OLD, 'on main')),
      worktreeOn('tasks/a', '/repo/a', parsed('a', NEW, 'in progress')),
    ])
    expect(shown(projectState)).toEqual(['a: /repo/a (in progress)'])
    expect(notDrafts(projectState)).toEqual(['a'])
  })

  it('counts a task shown from a task branch on the remote when another copy is on the remote’s final branch', () => {
    const projectState = state(
      [],
      [remote('origin/tasks/a', parsed('a', NEW), true)]
    )
    expect(shown(projectState)).toEqual(['a: origin/tasks/a (a)'])
    expect(notDrafts(projectState)).toEqual(['a'])
  })

  it('counts a copy that can’t be parsed', () => {
    expect(
      notDrafts(
        state(
          [worktreeOn('main', '/repo', broken('a'))],
          [remote('origin/main', broken('b'), true)]
        )
      )
    ).toEqual(['a', 'b'])
  })

  it('goes by the project’s final branch', () => {
    const worktrees = [
      worktreeOn('main', '/repo', parsed('a', OLD)),
      worktreeOn('master', '/repo-2', parsed('b', OLD)),
    ]
    expect(notDrafts(state(worktrees, [], 'main'))).toEqual(['a'])
    expect(notDrafts(state(worktrees, [], 'master'))).toEqual(['b'])
  })

  it('counts no worktree on a detached HEAD', () => {
    expect(
      notDrafts(state([worktreeOn(null, '/repo', parsed('a', OLD))]))
    ).toEqual([])
  })

  it('follows a worktree’s branch and the remote', () => {
    const task = parsed('a', OLD)
    expect(notDrafts(state([worktreeOn('tasks/a', '/repo', task)]))).toEqual([])
    expect(notDrafts(state([worktreeOn('main', '/repo', task)]))).toEqual(['a'])
    const onBranch = [worktreeOn('tasks/a', '/repo/a', task)]
    expect(
      notDrafts(state(onBranch, [remote('origin/tasks/a', task)]))
    ).toEqual([])
    expect(
      notDrafts(state(onBranch, [remote('origin/main', task, true)]))
    ).toEqual(['a'])
  })
})
