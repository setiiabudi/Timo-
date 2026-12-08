import type { DateFormatPreference, LanguagePreference, TimeFormatPreference, UserSettings } from './types'

export interface DisplayDatePreferences {
  language: LanguagePreference
  dateFormat: DateFormatPreference
  timeFormat: TimeFormatPreference
  weekStartsOn: 0 | 1
  timezone: string
}

let activePrefs: DisplayDatePreferences = {
  language: 'en',
  dateFormat: 'locale',
  timeFormat: '12h',
  weekStartsOn: 1,
  timezone: 'auto',
}

export function setDisplayPreferences(settings: Pick<UserSettings, 'language' | 'dateFormat' | 'timeFormat' | 'weekStartsOn' | 'calendarPrefs'>): void {
  activePrefs = {
    language: settings.language ?? 'en',
    dateFormat: settings.dateFormat ?? 'locale',
    timeFormat: settings.timeFormat ?? '12h',
    weekStartsOn: settings.weekStartsOn ?? 1,
    timezone: settings.calendarPrefs?.timezone || 'auto',
  }
}

export function getDisplayPreferences(): DisplayDatePreferences {
  return activePrefs
}

export function resolveTimezone(timezone = activePrefs.timezone): string {
  if (timezone && timezone !== 'auto') {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: timezone }).format(new Date())
      return timezone
    } catch {
      // Fall through to device timezone.
    }
  }
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

export const localeForLanguage = (language = activePrefs.language) => language === 'id' ? 'id-ID' : 'en-US'

export const asLocalDate = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())

export const isoDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

export const todayISO = (timezone = activePrefs.timezone): string => {
  const now = new Date()
  if (!timezone || timezone === 'auto') return isoDate(now)
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: resolveTimezone(timezone),
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now)
    const get = (type: string) => parts.find((part) => part.type === type)?.value
    const year = get('year')
    const month = get('month')
    const day = get('day')
    if (year && month && day) return `${year}-${month}-${day}`
  } catch {
    // Fallback to local date below.
  }
  return isoDate(now)
}

export const currentHourInTimezone = (timezone = activePrefs.timezone): number => {
  const now = new Date()
  if (!timezone || timezone === 'auto') return now.getHours()
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: resolveTimezone(timezone),
      hour: '2-digit',
      hour12: false,
    }).formatToParts(now)
    const raw = Number(parts.find((part) => part.type === 'hour')?.value)
    if (Number.isFinite(raw)) return raw % 24
  } catch {
    // Fallback to local hour.
  }
  return now.getHours()
}

export const addDays = (date: Date, amount: number) => {
  const result = new Date(date)
  result.setDate(result.getDate() + amount)
  return result
}

export const dateFromISO = (value: string) => new Date(`${value.slice(0, 10)}T12:00:00`)

function formatWithDatePreference(date: Date, prefs: DisplayDatePreferences, includeYear: boolean): string {
  const locale = localeForLanguage(prefs.language)
  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const year = date.getFullYear()
  if (prefs.dateFormat === 'ymd') return `${year}-${month}-${day}`
  if (prefs.dateFormat === 'dmy') {
    const monthName = date.toLocaleDateString(locale, { month: 'short' })
    return includeYear ? `${date.getDate()} ${monthName} ${year}` : `${date.getDate()} ${monthName}`
  }
  if (prefs.dateFormat === 'mdy') {
    const monthName = date.toLocaleDateString(locale, { month: 'short' })
    return includeYear ? `${monthName} ${date.getDate()}, ${year}` : `${monthName} ${date.getDate()}`
  }
  return date.toLocaleDateString(locale, includeYear ? { year: 'numeric', month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric' })
}

export const formatDate = (
  value: string | Date,
  options?: Intl.DateTimeFormatOptions,
  prefs: DisplayDatePreferences = activePrefs,
) => {
  const date = value instanceof Date ? value : dateFromISO(value)
  const locale = localeForLanguage(prefs.language)
  if (!options) return formatWithDatePreference(date, prefs, false)
  if (options.hour !== undefined || options.minute !== undefined) {
    const tzOption = prefs.timezone && prefs.timezone !== 'auto' ? { timeZone: resolveTimezone(prefs.timezone) } : {}
    return date.toLocaleDateString(locale, {
      ...options,
      hour12: prefs.timeFormat === '12h',
      ...tzOption,
    })
  }
  const hasOnlyShortDate = !options.weekday && (options.month === 'short' || options.month === 'numeric') && options.day === 'numeric'
  if (hasOnlyShortDate && prefs.dateFormat !== 'locale') {
    return formatWithDatePreference(date, prefs, Boolean(options.year))
  }
  return date.toLocaleDateString(locale, options)
}

export const formatLongDate = (value: string | Date, prefs: DisplayDatePreferences = activePrefs) => {
  const date = value instanceof Date ? value : dateFromISO(value)
  const locale = localeForLanguage(prefs.language)
  const weekday = date.toLocaleDateString(locale, { weekday: 'long' })
  if (prefs.dateFormat === 'ymd') return `${weekday}, ${isoDate(date)}`
  if (prefs.dateFormat === 'dmy') {
    return `${weekday}, ${date.getDate()} ${date.toLocaleDateString(locale, { month: 'long' })} ${date.getFullYear()}`
  }
  if (prefs.dateFormat === 'mdy') {
    return `${weekday}, ${date.toLocaleDateString(locale, { month: 'long', day: 'numeric', year: 'numeric' })}`
  }
  return date.toLocaleDateString(locale, { weekday: 'long', month: 'long', day: 'numeric' })
}

export const monthLabel = (date: Date, prefs: DisplayDatePreferences = activePrefs) =>
  date.toLocaleDateString(localeForLanguage(prefs.language), { month: 'long', year: 'numeric' })

export const startOfWeek = (date: Date, weekStartsOn: 0 | 1 = activePrefs.weekStartsOn) => {
  const offset = (date.getDay() - weekStartsOn + 7) % 7
  return addDays(asLocalDate(date), -offset)
}

export const monthGrid = (date: Date, weekStartsOn = activePrefs.weekStartsOn) => {
  const first = new Date(date.getFullYear(), date.getMonth(), 1)
  const offset = (first.getDay() - weekStartsOn + 7) % 7
  const start = addDays(first, -offset)
  const totalDays = offset + new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  const weeks = Math.ceil(totalDays / 7)
  return Array.from({ length: weeks * 7 }, (_, index) => addDays(start, index))
}

export const formatClock = (value: string, timeFormat: TimeFormatPreference = activePrefs.timeFormat) => {
  const [hourText = '0', minute = '00'] = value.split(':')
  const hour = Number(hourText)
  if (!Number.isFinite(hour)) return value
  if (timeFormat === '24h') return `${String(hour).padStart(2, '0')}:${minute.padStart(2, '0')}`
  return `${hour % 12 || 12}:${minute.padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`
}

export const durationMinutes = (start: string, end: string) => {
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  return eh * 60 + em - (sh * 60 + sm)
}

export function getLocalTimezoneName(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

export function weekdayShortLabels(weekStartsOn: 0 | 1, language: LanguagePreference = activePrefs.language): string[] {
  const sunday = new Date(2026, 0, 4) // Known Sunday
  const locale = localeForLanguage(language)
  const order = weekStartsOn === 0 ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 0]
  return order.map((dayIndex) => addDays(sunday, dayIndex).toLocaleDateString(locale, { weekday: 'short' }))
}
