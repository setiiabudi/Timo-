import { describe, expect, it } from 'vitest'
import { buildScheduleSuggestions } from './planner'

describe('schedule suggestions', () => {
  it('splits work around existing commitments and respects requested availability', () => {
    const result = buildScheduleSuggestions({
      tasks: [{ id: 'task-1', title: 'Database report', deadline: '2026-12-01', estimatedMinutes: 150, priority: 'High' }],
      events: [{ date: '2026-11-30', startTime: '09:00', endTime: '10:00', title: 'Class' }],
      startDate: '2026-11-30', endDate: '2026-11-30', dayStart: '09:00', dayEnd: '13:00', breakMinutes: 15,
    })
    expect(result.suggestions.map((item) => item.durationMinutes)).toEqual([90, 60])
    expect(result.suggestions.every((item) => item.startTime >= '10:00' && item.endTime <= '13:00')).toBe(true)
    expect(result.suggestions).toHaveLength(2)
    expect(result.unallocatedTaskIds).toEqual([])
  })

  it('reports work that cannot fit before its deadline instead of displacing commitments', () => {
    const result = buildScheduleSuggestions({
      tasks: [{ id: 'task-2', title: 'Essay', deadline: '2026-11-30', estimatedMinutes: 180, priority: 'Medium' }],
      events: [{ date: '2026-11-30', startTime: '09:00', endTime: '12:00', title: 'Class' }],
      startDate: '2026-11-30', endDate: '2026-11-30', dayStart: '09:00', dayEnd: '12:00', breakMinutes: 15,
    })
    expect(result.suggestions).toEqual([])
    expect(result.unallocatedTaskIds).toEqual(['task-2'])
  })
})
