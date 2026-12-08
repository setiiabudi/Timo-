import { describe, expect, it } from 'vitest'
import { learningDashboardState } from './learning-progress'
import type { LearningModule, LearningStatus } from './types'

const module = (id: string, status: LearningStatus, order: number): LearningModule => ({
  id, title: id, description: '', icon: 'book', status, estimatedMinutes: 60, order,
})

describe('dashboard learning card state', () => {
  it('shows the first-use state when the learner has no modules', () => {
    expect(learningDashboardState([])).toEqual({ status: 'empty' })
  })

  it('uses the actual progress of the first active module', () => {
    expect(learningDashboardState([module('done', 'Completed', 0), module('current', 'In Progress', 1)])).toEqual({
      status: 'active', module: module('current', 'In Progress', 1), progress: 10,
    })
  })

  it('shows a completed state when every learning module is complete', () => {
    expect(learningDashboardState([module('first', 'Completed', 0), module('second', 'Completed', 1)])).toEqual({
      status: 'complete', completedCount: 2,
    })
  })
})
