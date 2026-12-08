import { describe, expect, it } from 'vitest'
import type { Task } from '../domain/types'
import { createEmptyData } from './seed'
import { applySyncPatches, diffTimoData, mergeCommittedPatches } from './sync-patches'

const makeTask = (id = 'task-1'): Task => ({
  id,
  title: 'Write essay',
  subject: 'English',
  description: '',
  deadline: '2026-12-15T17:00',
  estimatedMinutes: 60,
  difficulty: 'Easy',
  importance: 1,
  createdAt: '2026-12-01T10:00:00.000Z',
  status: 'pending',
  checklist: [],
  sessions: [],
})

describe('Timo workspace sync patches', () => {
  it('diffs added and removed tasks by stable ID', () => {
    const base = createEmptyData()
    const withTask = { ...base, tasks: [makeTask()] }

    expect(diffTimoData(base, withTask, 0)).toContainEqual(expect.objectContaining({
      op: 'upsert',
      collection: 'tasks',
      key: 'task-1',
    }))
    expect(diffTimoData(withTask, base, 1)).toContainEqual(expect.objectContaining({
      op: 'delete',
      collection: 'tasks',
      key: 'task-1',
    }))
  })

  it('diffs a nested settings field without including the auth email', () => {
    const base = createEmptyData()
    const next = {
      ...base,
      settings: { ...base.settings, email: 'ignored@example.com', studentInfo: { ...base.settings.studentInfo, major: 'Math' } },
    }

    const patches = diffTimoData(base, next, 0)
    expect(patches).toContainEqual(expect.objectContaining({
      op: 'merge',
      collection: 'settings',
      key: 'singleton',
      changes: { '/studentInfo/major': 'Math' },
    }))
    expect(JSON.stringify(patches)).not.toContain('ignored@example.com')
  })

  it('preserves the authenticated email when applying a settings snapshot', () => {
    const base = createEmptyData()
    base.settings.email = 'verified@example.com'
    const incomingSettings = { ...createEmptyData().settings, email: 'stale@example.com', theme: 'dark' as const }
    const applied = applySyncPatches(base, [{
      op: 'upsert',
      collection: 'settings',
      key: 'singleton',
      changes: { '': incomingSettings },
      baseRevision: 0,
    }])

    expect(applied.settings.email).toBe('verified@example.com')
    expect(applied.settings.theme).toBe('dark')
  })

  it('applies task field patches while preserving unrelated fields', () => {
    const base = { ...createEmptyData(), tasks: [makeTask()] }
    const next = applySyncPatches(base, [{
      op: 'merge',
      collection: 'tasks',
      key: 'task-1',
      changes: { '/title': 'Final essay' },
      baseRevision: 0,
    }])

    expect(next.tasks[0]).toMatchObject({ title: 'Final essay', subject: 'English', status: 'pending' })
  })

  it('removes optional fields when their value becomes undefined', () => {
    const previousTask = { ...makeTask(), completedAt: '2026-12-02T10:00:00.000Z' }
    const base = { ...createEmptyData(), tasks: [previousTask] }
    const next = { ...base, tasks: [{ ...previousTask, completedAt: undefined }] }
    const patches = diffTimoData(base, next, 0)
    const applied = applySyncPatches(base, patches)

    expect(patches).toContainEqual(expect.objectContaining({
      collection: 'tasks',
      key: 'task-1',
      deletedFields: ['/completedAt'],
    }))
    expect(applied.tasks[0]).not.toHaveProperty('completedAt')
  })

  it('merges nested checklist entries by ID', () => {
    const base = { ...createEmptyData(), tasks: [{ ...makeTask(), checklist: [{ id: 'check-1', title: 'Read', completed: false }] }] }
    const next = {
      ...base,
      tasks: [{
        ...base.tasks[0],
        checklist: [
          { id: 'check-1', title: 'Read', completed: true },
          { id: 'check-2', title: 'Write', completed: false },
        ],
      }],
    }
    const applied = applySyncPatches(base, diffTimoData(base, next, 0))

    expect(applied.tasks[0].checklist).toEqual(next.tasks[0].checklist)
  })

  it('merges disjoint changes and chooses the higher revision for the same field', () => {
    const base = { ...createEmptyData(), tasks: [makeTask()] }
    const merged = mergeCommittedPatches(base, [
      { revision: 4, sessionId: 'device-a', patches: [{ op: 'merge', collection: 'tasks', key: 'task-1', changes: { '/title': 'Essay' }, baseRevision: 0 }] },
      { revision: 5, sessionId: 'device-b', patches: [{ op: 'merge', collection: 'tasks', key: 'task-1', changes: { '/status': 'completed' }, baseRevision: 0 }] },
      { revision: 6, sessionId: 'device-a', patches: [{ op: 'merge', collection: 'tasks', key: 'task-1', changes: { '/title': 'Final essay' }, baseRevision: 4 }] },
    ])

    expect(merged.tasks[0]).toMatchObject({ title: 'Final essay', status: 'completed' })
  })

  it('keeps a deletion when it is the latest committed operation', () => {
    const base = { ...createEmptyData(), tasks: [makeTask()] }
    const merged = mergeCommittedPatches(base, [
      { revision: 4, sessionId: 'device-a', patches: [{ op: 'merge', collection: 'tasks', key: 'task-1', changes: { '/title': 'Essay' }, baseRevision: 0 }] },
      { revision: 5, sessionId: 'device-b', patches: [{ op: 'delete', collection: 'tasks', key: 'task-1', baseRevision: 0 }] },
    ])

    expect(merged.tasks).toEqual([])
  })
})
