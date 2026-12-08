import { useState } from 'react'
import { FileUp } from 'lucide-react'
import { CalendarGlyph } from './CalendarGlyph'
import type { CalendarEvent, EventType, TimoData } from '../domain/types'
import type { ExtractedClass } from '../domain/schedule-import'
import { Dialog } from './UI'
import { ScheduleImportDialog } from './ScheduleImportDialog'

export type SeriesScope = 'single' | 'following' | 'all'
const types: EventType[] = ['Class', 'Study', 'Exam', 'Assignment', 'Meeting', 'Activity', 'Sport', 'Work', 'Personal', 'Others']

function addMinutesToClock(clock: string, minutes: number): string {
  const [h, m] = clock.split(':').map(Number)
  if (!Number.isFinite(h) || !Number.isFinite(m)) return '11:00'
  const total = Math.min(23 * 60 + 59, h * 60 + m + minutes)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

export function EventForm({ event, date, startTime, initialType = 'Activity', data, onImportClasses, onClose, onSave }: {
  event?: CalendarEvent; date: string; startTime?: string; initialType?: EventType; onClose: () => void
  data?: TimoData; onImportClasses?: (classes: ExtractedClass[], replaceLegacyImports: boolean) => void
  onSave: (event: CalendarEvent, scope: SeriesScope) => void
}) {
  const defaultStart = event?.startTime ?? startTime ?? '10:00'
  const defaultDuration = data?.settings.calendarPrefs.defaultEventDurationMinutes ?? 60
  const [title, setTitle] = useState(event?.title ?? '')
  const [eventDate, setEventDate] = useState(event?.date ?? date)
  const [start, setStart] = useState(defaultStart)
  const [end, setEnd] = useState(event?.endTime ?? addMinutesToClock(defaultStart, defaultDuration))
  const [type, setType] = useState<EventType>(event?.type ?? initialType)
  const [description, setDescription] = useState(event?.description ?? '')
  const [location, setLocation] = useState(event?.location ?? '')
  const [reminder, setReminder] = useState(event?.reminder ?? data?.settings.calendarPrefs.defaultReminder ?? '')
  const [repeat, setRepeat] = useState(event?.recurring === 'weekly')
  const [scope, setScope] = useState<SeriesScope>('single')
  const [error, setError] = useState('')
  const [importOpen, setImportOpen] = useState(false)
  const canImport = Boolean(data && onImportClasses)
  return <Dialog title={event ? 'Edit schedule' : 'Add new schedule'} onClose={onClose} className="form-dialog">
    <form className="form-stack" onSubmit={(submit) => {
      submit.preventDefault()
      if (!title.trim()) { setError('Give this event a name.'); return }
      if (end <= start) { setError('End time needs to be later than start time.'); return }
      onSave({ id: event?.id ?? `event-${Date.now()}`, title: title.trim(), date: eventDate, startTime: start, endTime: end, type, description: description.trim(), location: location.trim(), reminder, seriesId: repeat ? event?.seriesId ?? `series-${Date.now()}` : event?.seriesId, recurring: repeat ? 'weekly' : undefined, taskId: event?.taskId, manuallyEdited: true }, scope)
    }}>
      <label className="field"><span>Title <b>*</b></span><input autoFocus required value={title} onChange={(change) => setTitle(change.target.value)} placeholder="e.g. Study for exam" /></label>
      <label className="field"><span>Date <b>*</b></span><span className="input-with-icon"><CalendarGlyph size={16} /><input required type="date" value={eventDate} onChange={(change) => setEventDate(change.target.value)} /></span></label>
      <div className="field-row"><label className="field"><span>Start time</span><input required type="time" value={start} onChange={(change) => setStart(change.target.value)} /></label><label className="field"><span>End time</span><input required type="time" value={end} onChange={(change) => setEnd(change.target.value)} /></label></div>
      <fieldset className="field type-field"><legend>Type</legend><div className="type-options">{types.map((item) => <label key={item} className={`type-option ${type === item ? 'selected' : ''}`}><input type="radio" name="event-type" value={item} checked={type === item} onChange={() => setType(item)} />{item}</label>)}</div></fieldset>
      <label className="field"><span>Description <small>Optional</small></span><textarea rows={3} value={description} onChange={(change) => setDescription(change.target.value)} placeholder="Add more details..." /></label>
      {type === 'Class' && <label className="field"><span>Location <small>Optional</small></span><input value={location} onChange={(change) => setLocation(change.target.value)} placeholder="Room or building" /></label>}
      <label className="field"><span>Reminder <small>Optional</small></span><select value={reminder} onChange={(change) => setReminder(change.target.value)}><option value="">No reminder</option><option>At start time</option><option>15 minutes before</option><option>30 minutes before</option><option>1 hour before</option></select></label>
      {type === 'Class' && <label className="check-row"><input type="checkbox" checked={repeat} onChange={(change) => setRepeat(change.target.checked)} /> Repeat weekly</label>}
      {canImport && <div className="schedule-import-area"><div><strong>Import from a file</strong><p>Upload a PDF or image of your class schedule. Timo reads it and lets you review every class before saving.</p></div><button type="button" className="button button-secondary" onClick={() => setImportOpen(true)}><FileUp size={16} />Import file</button></div>}
      {event?.seriesId && <label className="field"><span>Apply changes to</span><select value={scope} onChange={(change) => setScope(change.target.value as SeriesScope)}><option value="single">This event</option><option value="following">This and following events</option><option value="all">All events in the series</option></select></label>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button className="button button-secondary" type="button" onClick={onClose}>Cancel</button><button className="button button-primary" type="submit">{event ? 'Save changes' : 'Add event'}</button></div>
    </form>
    {importOpen && data && onImportClasses && <ScheduleImportDialog data={data} onClose={() => setImportOpen(false)} onAddClasses={onImportClasses} />}
  </Dialog>
}
