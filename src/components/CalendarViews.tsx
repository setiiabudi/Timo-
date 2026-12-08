import { Plus } from 'lucide-react'
import { addDays, formatClock, formatDate, isoDate, startOfWeek } from '../domain/dates'
import type { CalendarEvent } from '../domain/types'

function EventButton({ event, onClick }: { event: CalendarEvent; onClick: () => void }) {
  return <button className={`week-event event-${event.type.toLowerCase()}`} onClick={onClick}><strong>{event.title}</strong><span>{formatClock(event.startTime)}–{formatClock(event.endTime)}</span></button>
}

export function WeekView({ date, events, weekStartsOn = 1, onSelectDate, onOpenEvent, onAdd }: {
  date: Date; events: CalendarEvent[]; weekStartsOn?: 0 | 1; onSelectDate: (date: string) => void
  onOpenEvent: (event: CalendarEvent) => void; onAdd: (date: string, time?: string) => void
}) {
  const dates = Array.from({ length: 7 }, (_, index) => addDays(startOfWeek(date, weekStartsOn), index))
  return <div className="week-view">{dates.map((day) => {
    const key = isoDate(day)
    const items = events.filter((event) => event.date === key).sort((a, b) => a.startTime.localeCompare(b.startTime))
    return <section className="week-day-column" key={key}><button className="week-day-heading" onClick={() => onSelectDate(key)}><span>{formatDate(day, { weekday: 'short' })}</span><strong>{day.getDate()}</strong></button>
      {items.map((event) => <EventButton key={event.id} event={event} onClick={() => onOpenEvent(event)} />)}
      <button className="week-add-button" onClick={() => onAdd(key)}><Plus size={15} />Add</button>
    </section>
  })}</div>
}

export function DayView({ date, events, onOpenEvent, onAdd }: {
  date: string; events: CalendarEvent[]; onOpenEvent: (event: CalendarEvent) => void; onAdd: (date: string, time: string) => void
}) {
  const hours = Array.from({ length: 15 }, (_, index) => index + 7)
  const items = events.filter((event) => event.date === date)
  return <div className="day-view">{hours.map((hour) => {
    const time = `${String(hour).padStart(2, '0')}:00`
    const current = items.filter((event) => Number(event.startTime.slice(0, 2)) === hour).sort((a, b) => a.startTime.localeCompare(b.startTime))
    return <div className="day-hour" key={hour}><span className="day-hour-label">{formatClock(time)}</span><div className="day-hour-content">{current.map((event) => <EventButton key={event.id} event={event} onClick={() => onOpenEvent(event)} />)}<button className="day-slot-add" aria-label={`Add schedule at ${formatClock(time)}`} onClick={() => onAdd(date, time)}><Plus size={15} /> Add a schedule</button></div></div>
  })}</div>
}
