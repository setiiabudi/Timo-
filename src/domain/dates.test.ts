import { describe, expect, it } from 'vitest'
import { formatClock, formatDate, formatLongDate, startOfWeek } from './dates'

describe('date and time formatting preferences', () => {
  it('formats 12-hour and 24-hour clocks consistently', () => {
    expect(formatClock('14:30', '12h')).toBe('2:30 PM')
    expect(formatClock('14:30', '24h')).toBe('14:30')
    expect(formatClock('09:05', '24h')).toBe('09:05')
  })

  it('respects dateFormat preferences', () => {
    const prefs = { language: 'en' as const, dateFormat: 'ymd' as const, timeFormat: '24h' as const, weekStartsOn: 1 as const, timezone: 'auto' }
    expect(formatDate('2026-12-06', undefined, prefs)).toBe('2026-12-06')
    expect(formatLongDate('2026-12-06', prefs)).toContain('2026-12-06')
  })

  it('supports Sunday vs Monday week start', () => {
    const wednesday = new Date(2026, 11, 9) // Wed Dec 9 2026
    expect(startOfWeek(wednesday, 1).getDay()).toBe(1) // Monday
    expect(startOfWeek(wednesday, 0).getDay()).toBe(0) // Sunday
  })
})
