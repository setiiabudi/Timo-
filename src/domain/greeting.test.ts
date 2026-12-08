import { describe, expect, it } from 'vitest'
import { greetingForLocalHour } from './greeting'

describe('time-based greetings', () => {
  it.each([
    [5, 'Good morning'], [11, 'Good morning'],
    [12, 'Good afternoon'], [17, 'Good afternoon'],
    [18, 'Good evening'], [23, 'Good evening'], [0, 'Good evening'], [4, 'Good evening'],
  ])('uses the local hour %i for the greeting', (hour, expected) => {
    expect(greetingForLocalHour(hour)).toBe(expected)
  })
})
