import { describe, expect, it } from 'vitest'
import { parseCalendarPages } from './calendar-pdf.mjs'

const item = (text, x, y) => ({ text, x, y })
const weekdays = (y) => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day, index) => item(day, 88 + index * 99, y))

describe('positioned PDF calendar extraction', () => {
  it('uses date cells and weekday columns rather than an outdated year heading or a 12-week recurrence', () => {
    const pages = [
      [item('MENBAT 2025', 52, 560), item('Sept', 52, 550), ...weekdays(540), item('1', 341, 530),
        item('22', 337, 400), item('24', 534, 400), item('25', 633, 400),
        item('12.30 - 14.45: DSA - RB - 3 -', 249, 382), item('Batavia 301', 249, 374),
        item('09.00 - 12.00: AI - AF - 5&6', 447, 382), item('12.00 - 15.00: SE - ADS - 5&6', 447, 365),
        item('10.00 - 11.30: 3D GA - ACJ - 5', 546, 382), item('13.30 - 15.00: 3D GA - ACJ - 6', 546, 365),
        item('NOV', 52, 250), ...weekdays(240), item('1', 140, 230),
        item('2', 239, 180), item('3', 338, 180), item('5', 535, 180), item('6', 634, 180),
        item('17.00 - 20.00: NS - M - 1&2', 151, 160), item('12.30 - 14.45: DSA - RB - 9', 249, 160), item('Batavia 301', 249, 152),
        item('12.00 - 15.00: MAD - W/ES - 1&2', 447, 160), item('10.00 - 11.30: OSD - ACJ - 1', 546, 160)],
    ]

    const result = parseCalendarPages(pages, 'STU 2026.1 - MENBAT.pdf')
    expect(new Set(result.map((entry) => entry.title)).size).toBe(7)
    expect(result.find((entry) => entry.title === 'AI').dates).toEqual(['2026-09-24'])
    expect(result.find((entry) => entry.title === 'MAD').dates).toEqual(['2026-11-05'])
    expect(result.find((entry) => entry.title === '3D GA' && entry.startTime === '10:00').dayOfWeek).toBe('Friday')
    expect(result.find((entry) => entry.title === 'DSA').dates).toEqual(['2026-09-22', '2026-11-03'])
  })

  it('carries the last date row across PDF page boundaries', () => {
    const result = parseCalendarPages([
      [item('Sept', 52, 500), ...weekdays(490), item('1', 341, 480), item('29', 337, 90)],
      [item('MENBAT 2025', 52, 560), item('12.30 - 14.45: DSA - RB - 4', 249, 540)],
    ], 'STU 2026.1.pdf')
    expect(result[0].dates).toEqual(['2026-09-29'])
  })

  it('resolves a class in an unlabeled adjacent-month cell using the printed date in its row', () => {
    const result = parseCalendarPages([[
      item('DES', 52, 240), ...weekdays(231), item('1', 341, 222), item('2', 440, 222),
      item('17.00 - 20.00: NS - M - 9&10', 151, 171),
    ]], 'STU 2026.1.pdf')
    expect(result[0].dates).toEqual(['2026-11-30'])
  })

  it('groups matching rooms with inconsistent spacing around Online', () => {
    const result = parseCalendarPages([[
      item('NOV', 52, 500), ...weekdays(490), item('1', 140, 480),
      item('2', 239, 420), item('17.00 - 20.00: NS - M - 1&2', 151, 402), item('Batavia 301 / Online', 151, 394),
      item('9', 239, 350), item('17.00 - 20.00: NS - M - 3&4', 151, 332), item('Batavia 301 /Online', 151, 324),
    ]], 'STU 2026.1.pdf')
    expect(result).toHaveLength(1)
    expect(result[0].dates).toEqual(['2026-11-02', '2026-11-09'])
  })
})
