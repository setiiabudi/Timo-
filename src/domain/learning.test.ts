import { describe, expect, it } from 'vitest'
import { buildLearningStudyPlan, learningOverview, modulesFromGenerated } from './learning'
import { todayISO } from './dates'
import type { CalendarEvent, LearningModule, LearningStatus, Task, UserSettings } from './types'

import { createEmptyData } from '../data/seed'

const settings: UserSettings = {
  ...createEmptyData().settings,
  displayName: 'Learner', studyStart: '09:00', studyEnd: '18:00', breakMinutes: 10,
}

const module = (id: string, status: LearningStatus, order: number, minutes = 60): LearningModule => ({
  id, title: id, description: '', icon: 'book', status, estimatedMinutes: minutes, order,
})

const event = (overrides: Partial<CalendarEvent>): CalendarEvent => ({
  id: 'event', title: 'Class', date: todayISO(), startTime: '09:00', endTime: '10:00',
  type: 'Class', description: '', reminder: '', ...overrides,
})

const task = (overrides: Partial<Task>): Task => ({
  id: 'task', title: 'Essay', subject: '', description: '', deadline: `${todayISO()}T23:59`,
  estimatedMinutes: 30, difficulty: 'Medium', importance: 3, createdAt: new Date().toISOString(),
  status: 'pending', checklist: [], sessions: [], ...overrides,
})

describe('learning overview', () => {
  it('reports real zero state before any goal exists', () => {
    expect(learningOverview([], [], [])).toEqual({
      total: 0, completed: 0, inProgress: 0, remaining: 0, percent: 0, completedModules: [],
    })
  })

  it('averages module progress instead of assuming completion', () => {
    const overview = learningOverview([
      module('done', 'Completed', 0), module('active', 'In Progress', 1), module('later', 'Not Started', 2),
    ], [], [])
    expect(overview).toMatchObject({ total: 3, completed: 1, inProgress: 1, remaining: 1, percent: 37 })
  })
})

describe('modulesFromGenerated', () => {
  it('keeps status and ids for matching titles and creates ids for new modules', () => {
    const existing = [
      { ...module('old-logic', 'Completed', 0), title: 'Logic' },
      { ...module('old-proof', 'In Progress', 1), title: 'Proof' },
    ]
    const generated = [
      { title: 'Logic', description: 'Updated', icon: 'brain', estimatedMinutes: 45 },
      { title: 'Proof', description: 'Same', icon: 'book', estimatedMinutes: 60 },
      { title: 'Sets', description: 'New', icon: 'layers', estimatedMinutes: 30 },
    ]
    const result = modulesFromGenerated(generated, existing)
    expect(result[0]).toMatchObject({ id: 'old-logic', status: 'Completed', description: 'Updated' })
    expect(result[1]).toMatchObject({ id: 'old-proof', status: 'In Progress', order: 1 })
    expect(result[2].status).toBe('Not Started')
    expect(result[2].id).not.toBe('old-logic')
    expect(result.map((item) => item.title)).toEqual(['Logic', 'Proof', 'Sets'])
  })
})

describe('buildLearningStudyPlan', () => {
  it('places study blocks around real calendar commitments', () => {
    const plan = buildLearningStudyPlan({
      modules: [module('logic', 'In Progress', 0, 60)], tasks: [], events: [event({ startTime: '09:00', endTime: '12:00' })], settings,
    })
    const learning = plan.items.filter((item) => item.source === 'learning')
    expect(learning).toHaveLength(1)
    expect(learning[0].refId).toBe('logic')
    if (learning[0].date === todayISO()) expect(learning[0].startTime >= '12:00').toBe(true)
    for (const item of learning) {
      expect(item.startTime >= '09:00' && item.endTime <= '18:00').toBe(true)
    }
  })

  it('uses only the AI focus modules that are still unfinished', () => {
    const plan = buildLearningStudyPlan({
      modules: [module('logic', 'In Progress', 0), module('proof', 'Not Started', 1), module('sets', 'Completed', 2)],
      tasks: [], events: [], settings,
      focus: [{ moduleId: 'proof', reason: 'Proofs unblock the next module.' }, { moduleId: 'sets', reason: 'Already finished.' }],
    })
    const learning = plan.items.filter((item) => item.source === 'learning')
    expect(learning.length).toBeGreaterThan(0)
    expect(learning.every((item) => item.refId === 'proof')).toBe(true)
    expect(learning.every((item) => item.reason === 'Proofs unblock the next module.')).toBe(true)
  })

  it('reports modules that cannot fit in the available study window', () => {
    const plan = buildLearningStudyPlan({
      modules: [module('logic', 'In Progress', 0, 90)], tasks: [], events: [],
      settings: { ...settings, studyStart: '09:00', studyEnd: '09:30' }, days: 1,
    })
    expect(plan.items.filter((item) => item.source === 'learning')).toHaveLength(0)
    expect(plan.skippedModuleIds).toContain('logic')
  })

  it('schedules real tasks first and reports the nearest deadline', () => {
    const plan = buildLearningStudyPlan({
      modules: [module('logic', 'In Progress', 0)], tasks: [task({})], events: [], settings,
    })
    expect(plan.items.some((item) => item.source === 'task' && item.refId === 'task')).toBe(true)
    expect(plan.nextDeadline?.title).toBe('Essay')
  })
})
