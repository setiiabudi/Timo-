import { describe, expect, it } from 'vitest'
import { analyzeTaskPriority, estimateTaskDuration, formatLateness } from './priority'

describe('task priority', () => {
  const now = new Date('2026-11-30T09:00:00')

  it('prioritizes a difficult, high-weight task due later today', () => {
    const result = analyzeTaskPriority({
      deadline: '2026-11-30T15:00:00', estimatedMinutes: 240, difficulty: 'Hard', importance: 20,
    }, now)
    expect(result.level).toBe('High')
    expect(result.reason).toMatch(/deadline|due/i)
  })

  it('keeps a distant, short, easy task at low priority', () => {
    const result = analyzeTaskPriority({
      deadline: '2026-12-20T15:00:00', estimatedMinutes: 30, difficulty: 'Easy', importance: 0,
    }, now)
    expect(result.level).toBe('Low')
  })

  it('raises a task priority when upcoming workload exceeds available study time', () => {
    const result = analyzeTaskPriority({
      deadline: '2026-12-08T15:00:00', estimatedMinutes: 30, difficulty: 'Easy', importance: 0,
    }, now, { pendingWorkloadMinutes: 900, availableMinutesPerDay: 60, otherDeadlinesWithinThreeDays: 3 })
    expect(result.level).toBe('Medium')
    expect(result.reason).toMatch(/workload|schedule/i)
  })

  it('estimates a longer duration for a hard project than a short reading task', () => {
    expect(estimateTaskDuration('Build a programming project', '', 'Hard')).toBeGreaterThan(
      estimateTaskDuration('Read chapter', '', 'Easy'),
    )
  })
})

describe('completion lateness', () => {
  it('describes hours and days late, but omits early completion', () => {
    expect(formatLateness('2026-11-30T09:00:00', '2026-11-30T11:00:00')).toBe('Completed 2 hours late')
    expect(formatLateness('2026-11-30T09:00:00', '2026-11-30T09:30:00')).toBe('Completed 30 minutes late')
    expect(formatLateness('2026-11-28T09:00:00', '2026-11-29T12:00:00')).toBe('Completed 1 day late')
    expect(formatLateness('2026-11-30T09:00:00', '2026-11-30T08:59:00')).toBeUndefined()
  })
})
