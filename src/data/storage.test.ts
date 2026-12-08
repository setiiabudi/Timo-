import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyData } from './seed'
import { loadData } from './storage'

beforeEach(() => window.localStorage.clear())

describe('empty first-run data', () => {
  it('starts with no personal records and an unset display name', () => {
    const data = createEmptyData()
    expect(data.tasks).toEqual([])
    expect(data.events).toEqual([])
    expect(data.topics).toEqual([])
    expect(data.roadmap).toEqual([])
    expect(data.expenses).toEqual([])
    expect(data.settings.displayName).toBe('')
  })

  it('removes only known demo records when upgrading an existing Budi sample', () => {
    window.localStorage.setItem('timo-data-v1', JSON.stringify({
      schemaVersion: 1,
      settings: { ...createEmptyData().settings, displayName: 'Budi Santoso', learningGoal: 'Build useful Python projects' },
      tasks: [{ id: 'task-programming' }, { id: 'my-task' }],
      events: [{ id: 'event-class' }, { id: 'my-event' }],
      topics: [{ id: 'topic-python' }, { id: 'my-topic' }],
      roadmap: [{ id: 'road-variables' }, { id: 'my-step' }],
      expenses: [{ id: 'expense-lunch', date: '2026-11-30' }, { id: 'my-expense', date: '2026-11-30' }],
      dailySummaries: [
        { date: '2026-11-30', generatedAt: '2026-12-01T10:00:00', total: 45000, transactionCount: 2, categoryTotals: {}, text: 'Example screenshot spending report.', source: 'rule-based' },
        { date: '2026-10-01', generatedAt: '2026-10-02T10:00:00', total: 8000, transactionCount: 1, categoryTotals: {}, text: 'A user-authored report.', source: 'rule-based' },
      ],
    }))

    const data = loadData()
    expect(data.schemaVersion).toBe(3)
    expect(data.settings.displayName).toBe('')
    expect(data.tasks.map((item) => item.id)).toEqual(['my-task'])
    expect(data.events.map((item) => item.id)).toEqual(['my-event'])
    expect(data.topics.map((item) => item.id)).toEqual(['my-topic'])
    expect(data.roadmap.map((item) => item.id)).toEqual(['my-step'])
    expect(data.learningGoal).toBeNull()
    expect(data.learningPath).toEqual([])
    expect(data.learningMaterials).toEqual([])
    expect(data.practiceAttempts).toEqual([])
    expect(data.expenses.map((item) => item.id)).toEqual(['my-expense'])
    expect(data.dailySummaries.map((item) => item.date)).toEqual(['2026-10-01'])
  })

  it('keeps saved user data on subsequent loads', () => {
    const data = createEmptyData()
    data.tasks.push({
      id: 'my-task', title: 'Essay', subject: '', description: '', deadline: '2026-12-10T17:00',
      estimatedMinutes: 60, difficulty: 'Easy', importance: 0, createdAt: '2026-11-30T10:00',
      status: 'pending', checklist: [], sessions: [],
    })
    data.learningGoal = { title: 'Calculus', purpose: 'Prepare for my exam.', approach: 'Guided', createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z' }
    data.learningPath.push({ id: 'module-limits', title: 'Limits', description: 'Understand limits.', icon: 'calculator', status: 'In Progress', estimatedMinutes: 45, order: 0, startedAt: '2026-12-01T10:00:00.000Z' })
    data.practiceAttempts.push({ id: 'attempt-1', moduleId: 'module-limits', questionId: 'q1', answerIndex: 2, correct: true, answeredAt: '2026-12-02T10:00:00.000Z' })
    window.localStorage.setItem('timo-data-v1', JSON.stringify(data))
    const loaded = loadData()
    expect(loaded.tasks.map((item) => item.id)).toEqual(['my-task'])
    expect(loaded.learningGoal?.title).toBe('Calculus')
    expect(loaded.learningPath[0]).toMatchObject({ title: 'Limits', status: 'In Progress' })
    expect(loaded.practiceAttempts[0]).toMatchObject({ questionId: 'q1', correct: true })
  })

  it('removes remaining legacy screenshot records even if the display name was edited', () => {
    window.localStorage.setItem('timo-data-v1', JSON.stringify({
      schemaVersion: 1,
      settings: { ...createEmptyData().settings, displayName: 'Alex' },
      tasks: [{ id: 'task-ai-project' }, { id: 'my-task' }],
      events: [{ id: 'event-class-tomorrow' }],
      topics: [{ id: 'topic-python' }],
      roadmap: [{ id: 'road-functions' }],
      expenses: [{ id: 'expense-yesterday', date: '2026-11-29' }],
      dailySummaries: [{ date: '2026-11-29', generatedAt: '', total: 18000, transactionCount: 1, categoryTotals: {}, text: 'Legacy summary', source: 'rule-based' }],
    }))
    const data = loadData()
    expect(data.settings.displayName).toBe('Alex')
    expect(data.tasks).toEqual([{ id: 'my-task' }])
    expect(data.events).toEqual([])
    expect(data.topics).toEqual([])
    expect(data.roadmap).toEqual([])
    expect(data.expenses).toEqual([])
    expect(data.dailySummaries).toEqual([])
  })

  it('also clears known screenshot records from an already-upgraded browser store', () => {
    window.localStorage.setItem('timo-data-v1', JSON.stringify({
      ...createEmptyData(),
      settings: { ...createEmptyData().settings, displayName: 'Alex' },
      tasks: [{ id: 'task-ai-project' }, { id: 'personal-task' }],
    }))
    expect(loadData().tasks.map((item) => item.id)).toEqual(['personal-task'])
  })
})
