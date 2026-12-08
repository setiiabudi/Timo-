import type { CalendarEvent } from './types'

export const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const
export type Weekday = typeof weekdays[number]

export interface ExtractedClass {
  id: string
  title: string
  dayOfWeek: Weekday
  startTime: string
  endTime: string
  location: string | null
  confidence: number
  dates: string[]
}

export interface ScheduleConflict { eventId: string; date: string; withTitles: string[] }

export const isLegacyImportedClass = (event: CalendarEvent) => event.type === 'Class' && event.description === 'Imported class schedule' && event.recurring === 'weekly' && Boolean(event.seriesId)

const clockPattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const datePattern = /^\d{4}-\d{2}-\d{2}$/
const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5))

export function normalizeScheduleClasses(value: unknown): Omit<ExtractedClass, 'id'>[] {
  if (!Array.isArray(value) || value.length > 60) throw new Error('Schedule extraction returned an invalid number of classes.')
  if (value.reduce((count, entry) => count + (Array.isArray(entry?.dates) ? entry.dates.length : 0), 0) > 500) throw new Error('Schedule extraction returned too many class dates.')
  return value.map((entry) => {
    if (!entry || typeof entry !== 'object') throw new Error('A class entry could not be read.')
    const item = entry as Record<string, unknown>
    const title = typeof item.title === 'string' ? item.title.trim() : ''
    const dayOfWeek = item.dayOfWeek
    const startTime = item.startTime
    const endTime = item.endTime
    const location = item.location
    const confidence = item.confidence
    const dates = item.dates
    if (!title || title.length > 120 || !weekdays.includes(dayOfWeek as Weekday)) throw new Error('A class needs a name and a valid weekday.')
    if (typeof startTime !== 'string' || typeof endTime !== 'string' || !clockPattern.test(startTime) || !clockPattern.test(endTime) || minutes(endTime) <= minutes(startTime)) {
      throw new Error(`The time for ${title} needs to be a valid start and end time.`)
    }
    if (location !== null && (typeof location !== 'string' || location.length > 120)) throw new Error(`The location for ${title} is not valid.`)
    if (typeof confidence !== 'number' || !Number.isFinite(confidence) || confidence < 0 || confidence > 1) throw new Error(`The confidence for ${title} is not valid.`)
    if (!Array.isArray(dates) || !dates.length || dates.length > 60) throw new Error(`Choose the actual meeting dates for ${title}.`)
    for (const value of dates) {
      if (typeof value !== 'string' || !datePattern.test(value)) throw new Error(`The date for ${title} is not valid.`)
      const parsed = new Date(`${value}T00:00:00Z`)
      if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new Error(`The date for ${title} is not valid.`)
      if (weekdays[(parsed.getUTCDay() + 6) % 7] !== dayOfWeek) throw new Error(`The date for ${title} does not match its weekday.`)
    }
    return { title, dayOfWeek, startTime, endTime, location, confidence, dates: [...new Set(dates)].sort() } as Omit<ExtractedClass, 'id'>
  })
}

export function createScheduledClassEvents(classes: ExtractedClass[], existingEvents: CalendarEvent[]): {
  events: CalendarEvent[]; conflicts: ScheduleConflict[]
} {
  const events: CalendarEvent[] = []
  const conflicts: ScheduleConflict[] = []
  for (const classItem of classes) {
    for (const date of classItem.dates) {
      if (existingEvents.some((event) => event.type === 'Class' && event.date === date && event.title === classItem.title && event.startTime === classItem.startTime && event.endTime === classItem.endTime)) continue
      const id = `${classItem.id}-${date}`
      const overlaps = [...existingEvents, ...events].filter((event) => event.date === date && classItem.startTime < event.endTime && classItem.endTime > event.startTime)
      if (overlaps.length) conflicts.push({ eventId: id, date, withTitles: overlaps.map((event) => event.title) })
      events.push({
        id, title: classItem.title, date, startTime: classItem.startTime,
        endTime: classItem.endTime, type: 'Class', description: 'Imported class schedule', location: classItem.location ?? undefined,
        reminder: '',
      })
    }
  }
  return { events: events.sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)), conflicts }
}
