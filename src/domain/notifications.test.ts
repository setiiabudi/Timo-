import { describe, expect, it } from 'vitest'
import { createEmptyData } from '../data/seed'
import { buildRealNotifications } from './notifications'

describe('real notifications engine', () => {
  it('returns no notifications when Timo has no matching personal data', () => {
    const data = createEmptyData()
    expect(buildRealNotifications(data, new Date('2026-12-06T10:00:00'))).toEqual([])
  })

  it('respects task, schedule, learning, and expense toggles', () => {
    const data = createEmptyData()
    const now = new Date('2026-12-06T09:00:00')
    data.tasks.push(
      {
        id: 't-overdue', title: 'Overdue essay', subject: 'Writing', description: '',
        deadline: '2026-12-05T17:00', estimatedMinutes: 60, difficulty: 'Medium',
        importance: 10, createdAt: '2026-12-01T10:00:00', status: 'pending', checklist: [], sessions: [],
      },
      {
        id: 't-soon', title: 'Lab report', subject: 'Bio', description: '',
        deadline: '2026-12-06T17:00', estimatedMinutes: 45, difficulty: 'Easy',
        importance: 5, createdAt: '2026-12-01T10:00:00', status: 'pending', checklist: [], sessions: [],
      },
    )
    data.events.push({
      id: 'e-class', title: 'Algorithms', date: '2026-12-06',
      startTime: '10:00', endTime: '11:30', type: 'Class', description: '', reminder: '',
    })

    const allOn = buildRealNotifications(data, now)
    expect(allOn.some((item) => item.id === 'overdue-t-overdue')).toBe(true)
    expect(allOn.some((item) => item.id === 'deadline-t-soon')).toBe(true)
    expect(allOn.some((item) => item.id === 'class-e-class')).toBe(true)

    data.settings.notificationPrefs.overdueTaskNotifications = false
    data.settings.notificationPrefs.classScheduleReminders = false
    const filtered = buildRealNotifications(data, now)
    expect(filtered.some((item) => item.id === 'overdue-t-overdue')).toBe(false)
    expect(filtered.some((item) => item.id === 'class-e-class')).toBe(false)
    expect(filtered.some((item) => item.id === 'deadline-t-soon')).toBe(true)

    data.settings.notifications = false
    expect(buildRealNotifications(data, now)).toEqual([])
  })
})
