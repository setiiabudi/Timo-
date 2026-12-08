import { describe, expect, it } from 'vitest'
import { calendarDotTone } from './calendar-dots'

describe('calendar activity dot tones', () => {
  const today = '2026-12-01'

  it('shows gray for past dates and blue for today and future dates with activity', () => {
    expect(calendarDotTone('2026-11-30', today, true)).toBe('past')
    expect(calendarDotTone(today, today, true)).toBe('blue')
    expect(calendarDotTone('2026-12-02', today, true)).toBe('blue')
  })

  it('shows no dot when a date has no activity', () => {
    expect(calendarDotTone('2026-11-30', today, false)).toBeUndefined()
    expect(calendarDotTone(today, today, false)).toBeUndefined()
    expect(calendarDotTone('2026-12-02', today, false)).toBeUndefined()
  })
})
