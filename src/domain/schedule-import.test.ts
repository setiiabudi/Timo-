import { describe, expect, it } from 'vitest'
import { createScheduledClassEvents, isLegacyImportedClass, normalizeScheduleClasses } from './schedule-import'

describe('schedule extraction review data', () => {
  it('normalizes valid weekdays and rejects malformed or conflicting time ranges', () => {
    expect(normalizeScheduleClasses([{ title: 'Database Systems', dayOfWeek: 'Monday', startTime: '08:00', endTime: '10:00', location: 'B204', confidence: 0.95, dates: ['2026-11-09', '2026-11-02', '2026-11-09'] }])).toEqual([
      { title: 'Database Systems', dayOfWeek: 'Monday', startTime: '08:00', endTime: '10:00', location: 'B204', confidence: 0.95, dates: ['2026-11-02', '2026-11-09'] },
    ])
    expect(() => normalizeScheduleClasses([{ title: '', dayOfWeek: 'Funday', startTime: '10:00', endTime: '09:00', location: null, confidence: 2 }])).toThrow()
    expect(() => normalizeScheduleClasses([{ title: 'Math', dayOfWeek: 'Monday', startTime: '08:00', endTime: '10:00', location: null, confidence: 0.9, dates: ['2026-11-03'] }])).toThrow(/weekday/i)
    expect(() => normalizeScheduleClasses([{ title: 'Math', dayOfWeek: 'Monday', startTime: '08:00', endTime: '10:00', location: null, confidence: 0.9, dates: ['2026-02-30'] }])).toThrow(/date/i)
  })

  it('imports only dated meetings from each semester phase and never extends into February', () => {
    const result = createScheduledClassEvents([
      { id: 'ai', title: 'AI', dayOfWeek: 'Thursday', startTime: '09:00', endTime: '12:00', location: 'Batavia 301', confidence: 0.9, dates: ['2026-09-24', '2026-10-01'] },
      { id: 'dsa', title: 'DSA', dayOfWeek: 'Tuesday', startTime: '12:30', endTime: '14:45', location: 'Batavia 301', confidence: 0.9, dates: ['2026-09-22', '2026-11-10', '2026-12-15'] },
      { id: 'mad', title: 'MAD', dayOfWeek: 'Thursday', startTime: '12:00', endTime: '15:00', location: null, confidence: 0.9, dates: ['2026-11-05', '2026-12-03'] },
    ], [
      { id: 'personal', title: 'Doctor', date: '2026-11-10', startTime: '13:00', endTime: '13:30', type: 'Activity', description: '', reminder: '' },
    ])
    expect(result.events).toHaveLength(7)
    expect(result.events.map((event) => event.date).sort()).toEqual(['2026-09-22', '2026-09-24', '2026-10-01', '2026-11-05', '2026-11-10', '2026-12-03', '2026-12-15'])
    expect(result.events.some((event) => event.title === 'AI' && event.date >= '2026-11-01')).toBe(false)
    expect(result.events.every((event) => !event.recurring && !event.seriesId)).toBe(true)
    expect(result.conflicts).toEqual([{ eventId: 'dsa-2026-11-10', date: '2026-11-10', withTitles: ['Doctor'] }])
  })

  it('does not duplicate an existing class on the same date and time', () => {
    const result = createScheduledClassEvents([
      { id: 'ai', title: 'AI', dayOfWeek: 'Thursday', startTime: '09:00', endTime: '12:00', location: null, confidence: 0.9, dates: ['2026-09-24'] },
    ], [{ id: 'already-added', title: 'AI', date: '2026-09-24', startTime: '09:00', endTime: '12:00', type: 'Class', description: 'Imported class schedule', reminder: '' }])
    expect(result.events).toEqual([])
    expect(result.conflicts).toEqual([])
  })

  it('distinguishes old generated weekly imports from manually created or newly dated events', () => {
    expect(isLegacyImportedClass({ id: 'old', seriesId: 'old-series', recurring: 'weekly', type: 'Class', title: 'AI', date: '2026-12-01', startTime: '09:00', endTime: '12:00', description: 'Imported class schedule', reminder: '' })).toBe(true)
    expect(isLegacyImportedClass({ id: 'manual', seriesId: 'manual-series', recurring: 'weekly', type: 'Class', title: 'AI', date: '2026-12-01', startTime: '09:00', endTime: '12:00', description: 'My own class', reminder: '' })).toBe(false)
    expect(isLegacyImportedClass({ id: 'dated', type: 'Class', title: 'AI', date: '2026-09-24', startTime: '09:00', endTime: '12:00', description: 'Imported class schedule', reminder: '' })).toBe(false)
  })
})
