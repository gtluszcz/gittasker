import { describe, expect, it } from 'vitest'
import {
  GITTASKER_FIRST_COMMIT_AT,
  migrate,
  migrateV1,
  migrateV2,
  migrateV3,
  migrateV4,
  migrateV5,
  migrateV6,
  migrateV7,
} from '@monorepo/filesystem/src/taskFile/migrations'
import type {
  ContentV1,
  ContentV8,
} from '@monorepo/filesystem/src/taskFile/versions'

// The `createdAt` every task migrated from before version 6 gets: when the
// repo's first commit was made.
const FIRST_COMMIT_AT = '2025-11-20T09:19:47.000Z'
describe('migrateV1', () => {
  it('keeps the title and description and marks the task finished', () => {
    expect(
      migrateV1({ version: 1, title: 'Old', description: 'Definition' })
    ).toEqual({
      version: 2,
      title: 'Old',
      status: 'finished',
      description: 'Definition',
    })
  })
})

describe('migrateV2', () => {
  it('keeps every field and dates the task to when version 3 came', () => {
    expect(
      migrateV2({
        version: 2,
        title: 'Old',
        status: 'to_do',
        description: 'Definition',
      })
    ).toEqual({
      version: 3,
      title: 'Old',
      status: 'to_do',
      updatedAt: '2026-10-25T09:59:31.862Z',
      description: 'Definition',
    })
  })
})

describe('migrateV7', () => {
  it('keeps every field and gives the task no blockers', () => {
    expect(
      migrateV7({
        version: 7,
        title: 'Old',
        status: 'to_do',
        updatedAt: '2026-10-25T10:42:07.123Z',
        summary: 'S',
        areas: ['web'],
        related: ['abc'],
        pr: 16,
        type: 'fix',
        createdAt: '2026-10-20T08:01:02.003Z',
        tags: ['board'],
        description: 'Definition',
      })
    ).toEqual({
      version: 8,
      title: 'Old',
      status: 'to_do',
      updatedAt: '2026-10-25T10:42:07.123Z',
      summary: 'S',
      areas: ['web'],
      related: ['abc'],
      pr: 16,
      type: 'fix',
      createdAt: '2026-10-20T08:01:02.003Z',
      tags: ['board'],
      blockedBy: [],
      description: 'Definition',
    })
  })
})

describe('migrateV6', () => {
  it('keeps every field and gives the task no tags', () => {
    expect(
      migrateV6({
        version: 6,
        title: 'Old',
        status: 'to_do',
        updatedAt: '2026-10-25T10:42:07.123Z',
        summary: 'S',
        areas: ['web'],
        related: ['abc'],
        pr: 16,
        type: 'fix',
        createdAt: '2026-10-20T08:01:02.003Z',
        description: 'Definition',
      })
    ).toEqual({
      version: 7,
      title: 'Old',
      status: 'to_do',
      updatedAt: '2026-10-25T10:42:07.123Z',
      summary: 'S',
      areas: ['web'],
      related: ['abc'],
      pr: 16,
      type: 'fix',
      createdAt: '2026-10-20T08:01:02.003Z',
      tags: [],
      description: 'Definition',
    })
  })
})

describe('migrateV5', () => {
  it('keeps every field and dates the task to the first commit', () => {
    expect(
      migrateV5({
        version: 5,
        title: 'Old',
        status: 'to_do',
        updatedAt: '2026-10-25T10:42:07.123Z',
        summary: 'S',
        areas: ['web'],
        related: ['abc'],
        pr: 16,
        type: 'fix',
        description: 'Definition',
      })
    ).toEqual({
      version: 6,
      title: 'Old',
      status: 'to_do',
      updatedAt: '2026-10-25T10:42:07.123Z',
      summary: 'S',
      areas: ['web'],
      related: ['abc'],
      pr: 16,
      type: 'fix',
      createdAt: FIRST_COMMIT_AT,
      description: 'Definition',
    })
  })

  it("uses the first commit's time (2025-11-20T10:19:47+01:00)", () => {
    expect(GITTASKER_FIRST_COMMIT_AT).toBe(FIRST_COMMIT_AT)
    expect(new Date('2025-11-20T10:19:47+01:00').toISOString()).toBe(
      GITTASKER_FIRST_COMMIT_AT
    )
  })
})

describe('migrateV4', () => {
  it('keeps every field and makes the task a feature', () => {
    expect(
      migrateV4({
        version: 4,
        title: 'Old',
        status: 'to_do',
        updatedAt: '2026-10-25T10:42:07.123Z',
        summary: 'S',
        areas: ['web'],
        related: ['abc'],
        pr: 16,
        description: 'Definition',
      })
    ).toEqual({
      version: 5,
      title: 'Old',
      status: 'to_do',
      updatedAt: '2026-10-25T10:42:07.123Z',
      summary: 'S',
      areas: ['web'],
      related: ['abc'],
      pr: 16,
      type: 'feature',
      description: 'Definition',
    })
  })
})

describe('migrateV3', () => {
  it('keeps every field and leaves the fields for agents empty', () => {
    expect(
      migrateV3({
        version: 3,
        title: 'Old',
        status: 'to_do',
        updatedAt: '2026-10-25T10:42:07.123Z',
        description: 'Definition',
      })
    ).toEqual({
      version: 4,
      title: 'Old',
      status: 'to_do',
      updatedAt: '2026-10-25T10:42:07.123Z',
      summary: '',
      areas: [],
      related: [],
      pr: null,
      description: 'Definition',
    })
  })
})

describe('migrate', () => {
  const v1: ContentV1 = { version: 1, title: 'Old', description: 'Definition' }

  it('migrates one version at a time up to the latest', () => {
    expect(migrate(v1)).toEqual({
      version: 8,
      title: 'Old',
      status: 'finished',
      updatedAt: '2026-10-25T09:59:31.862Z',
      summary: '',
      areas: [],
      related: [],
      pr: null,
      type: 'feature',
      createdAt: FIRST_COMMIT_AT,
      tags: [],
      blockedBy: [],
      description: 'Definition',
    })
  })

  it('starts from any version', () => {
    expect(
      migrate({
        version: 6,
        title: 'Task',
        status: 'to_do',
        updatedAt: '2026-10-25T10:42:07.123Z',
        summary: 'S',
        areas: ['web'],
        related: ['abc'],
        pr: 16,
        type: 'fix',
        createdAt: '2026-10-20T08:01:02.003Z',
        description: 'Definition',
      })
    ).toMatchObject({
      version: 8,
      type: 'fix',
      createdAt: '2026-10-20T08:01:02.003Z',
      tags: [],
      blockedBy: [],
    })
  })

  it('leaves the latest version as it is', () => {
    const latest: ContentV8 = {
      version: 8,
      title: 'New',
      status: 'to_do',
      updatedAt: '2026-10-25T10:42:07.123Z',
      summary: 'S',
      areas: [],
      related: [],
      pr: null,
      type: 'fix',
      createdAt: '2026-10-20T08:01:02.003Z',
      tags: [],
      blockedBy: [],
      description: '',
    }

    expect(migrate(latest)).toBe(latest)
  })

  it('passes an error on', () => {
    const error = new Error('Migration failed')

    expect(migrate(error)).toBe(error)
  })

  it('does not change its input', () => {
    const copy = structuredClone(v1)
    migrate(v1)

    expect(v1).toEqual(copy)
  })
})
