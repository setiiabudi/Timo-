import { useState } from 'react'
import { Clock3, MapPin, Pencil, Trash2 } from 'lucide-react'
import { CalendarGlyph } from './CalendarGlyph'
import type { CalendarEvent } from '../domain/types'
import { formatClock, formatLongDate } from '../domain/dates'
import { Dialog } from './UI'
import type { SeriesScope } from './EventForm'

export function EventDetail({ event, onClose, onEdit, onDelete }: {
  event: CalendarEvent; onClose: () => void; onEdit: (event: CalendarEvent) => void
  onDelete: (event: CalendarEvent, scope: SeriesScope) => void
}) {
  const [confirm, setConfirm] = useState(false)
  const [scope, setScope] = useState<SeriesScope>('single')
  return <Dialog title="Schedule details" onClose={onClose} className="event-detail-dialog">
    <div className="event-detail"><span className={`event-type-mark event-${event.type.toLowerCase()}`}>{event.type}</span><h3>{event.title}</h3>
      <div className="event-fact"><CalendarGlyph size={17} /><span>{formatLongDate(event.date)}</span></div><div className="event-fact"><Clock3 size={17} /><span>{formatClock(event.startTime)}–{formatClock(event.endTime)}</span></div>
      {event.location && <div className="event-fact"><MapPin size={17} /><span>{event.location}</span></div>}{event.description && <p className="muted-copy">{event.description}</p>}{event.reminder && <p className="muted-copy">Reminder: {event.reminder}</p>}
      {confirm ? <div className="confirm-delete"><strong>Delete “{event.title}”?</strong><p>This schedule item will be removed from your calendar.</p>{event.seriesId && <label className="field"><span>Delete</span><select value={scope} onChange={(change) => setScope(change.target.value as SeriesScope)}><option value="single">This event</option><option value="following">This and following events</option><option value="all">All events in the series</option></select></label>}<div><button className="button button-secondary" onClick={() => setConfirm(false)}>Keep event</button><button className="button button-danger" onClick={() => onDelete(event, scope)}>Delete event</button></div></div> : <div className="dialog-actions"><button className="button button-danger-quiet" onClick={() => setConfirm(true)}><Trash2 size={16} />Delete</button><button className="button button-secondary" onClick={() => onEdit(event)}><Pencil size={16} />Edit schedule</button></div>}
    </div>
  </Dialog>
}
