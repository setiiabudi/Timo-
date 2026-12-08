import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { calendarDotTone } from '../domain/calendar-dots'
import { formatDate, isoDate, monthGrid, monthLabel } from '../domain/dates'

export function MonthGrid({ month, selectedDate, activityDates, compact = false, weekStartsOn = 1, weekdayLabels, onMonthChange, onSelectDate, onAddDate }: {
  month: Date; selectedDate: string; activityDates: Set<string>; compact?: boolean
  weekStartsOn?: 0 | 1; weekdayLabels?: string[]
  onMonthChange: (month: Date) => void; onSelectDate: (date: string) => void; onAddDate?: (date: string) => void
}) {
  const cells = monthGrid(month, weekStartsOn)
  const today = isoDate(new Date())
  const labels = weekdayLabels ?? (weekStartsOn === 0 ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
  return <div className={`month-grid-wrap ${compact ? 'month-grid-compact' : ''}`}>
    <div className="month-grid-heading"><div className="month-grid-title">{compact && <img src="/images/calendar-mark.png" alt="" />}<h2>{monthLabel(month)}</h2></div><div className="month-controls">
      <button className="icon-button" aria-label="Previous month" onClick={() => onMonthChange(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft size={18} /></button>
      <button className="icon-button" aria-label="Next month" onClick={() => onMonthChange(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight size={18} /></button>
    </div></div>
    <div className="calendar-grid" aria-label={monthLabel(month)}>
      {labels.map((label) => <span className="calendar-weekday" key={label}>{label}</span>)}
      {cells.map((date) => {
        const key = isoDate(date)
        const isCurrentMonth = date.getMonth() === month.getMonth()
        const tone = calendarDotTone(key, today, activityDates.has(key))
        const dotLabel = tone ? `, ${tone === 'past' ? 'past' : 'upcoming'} activity` : ''
        return <button key={key} data-date={key} aria-label={`${formatDate(date, { weekday: 'long', month: 'long', day: 'numeric' })}${key === today ? ', today' : ''}${dotLabel}`} aria-pressed={selectedDate === key} aria-current={key === today ? 'date' : undefined} className={`calendar-day ${!isCurrentMonth ? 'outside-month' : ''} ${key === today ? 'today' : ''} ${selectedDate === key ? 'selected' : ''}`} onClick={() => {
          if (onAddDate && selectedDate === key) onAddDate(key)
          else onSelectDate(key)
        }}>
          <span>{date.getDate()}</span>{tone && <i className={`activity-dot ${tone === 'past' ? 'activity-dot-past' : 'activity-dot-blue'}`} aria-hidden="true" />}
          {onAddDate && selectedDate === key && <span className="day-add" aria-hidden="true"><Plus size={13} /></span>}
        </button>
      })}
    </div>
    {!compact && <div className="calendar-legend">{activityDates.size ? <><span className="activity-dot" /> Activity scheduled</> : <span>No activities scheduled yet</span>}<small>Click a date again to add</small></div>}
  </div>
}
