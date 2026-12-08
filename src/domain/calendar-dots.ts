export type CalendarDotTone = 'past' | 'blue'

export function calendarDotTone(eventDate: string, todayLocalDate: string, hasActivity: boolean): CalendarDotTone | undefined {
  if (!hasActivity) return undefined
  return eventDate.slice(0, 10) < todayLocalDate.slice(0, 10) ? 'past' : 'blue'
}
