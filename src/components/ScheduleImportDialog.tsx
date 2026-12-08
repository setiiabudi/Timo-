import { useMemo, useState } from 'react'
import { AlertTriangle, Check, FileUp, LoaderCircle } from 'lucide-react'
import { addDays, dateFromISO, formatDate, isoDate } from '../domain/dates'
import { createScheduledClassEvents, isLegacyImportedClass, normalizeScheduleClasses, type ExtractedClass, weekdays } from '../domain/schedule-import'
import { extractScheduleClasses } from '../api/schedule'
import type { TimoData } from '../domain/types'
import { Badge, Dialog } from './UI'

interface ClassForReview extends ExtractedClass { include: boolean }

export function ScheduleImportDialog({ data, onClose, onAddClasses }: {
  data: TimoData; onClose: () => void
  onAddClasses: (classes: ExtractedClass[], replaceLegacyImports: boolean) => void
}) {
  const [fileName, setFileName] = useState('')
  const [extracting, setExtracting] = useState(false)
  const [extractError, setExtractError] = useState('')
  const [extractedClasses, setExtractedClasses] = useState<ClassForReview[]>([])
  const [replaceLegacyImports, setReplaceLegacyImports] = useState(false)
  const [error, setError] = useState('')
  const selectedExtractedClasses = extractedClasses.filter((item) => item.include)
  const legacyImportedEvents = data.events.filter(isLegacyImportedClass)
  const existingDuringImport = replaceLegacyImports ? data.events.filter((item) => !isLegacyImportedClass(item)) : data.events
  const extractedSchedule = useMemo(() => createScheduledClassEvents(selectedExtractedClasses, existingDuringImport), [selectedExtractedClasses, existingDuringImport])
  const selectedSessions = selectedExtractedClasses.reduce((count, item) => count + item.dates.length, 0)

  const handleScheduleUpload = async (file?: File) => {
    if (!file) return
    setFileName(file.name)
    setExtracting(true)
    setExtractError('')
    setExtractedClasses([])
    try {
      const classes = await extractScheduleClasses(file)
      if (!classes.length) {
        setExtractError('No dated class meetings were clearly visible in this file. You can enter them manually.')
      } else {
        setExtractedClasses(classes.map((item) => ({ ...item, include: item.confidence >= 0.65 })))
      }
    } catch (error) {
      setExtractError(error instanceof Error ? error.message : 'Timo could not read this schedule. Add classes manually instead.')
    } finally {
      setExtracting(false)
    }
  }

  const updateExtractedClass = (id: string, patch: Partial<ClassForReview>) => setExtractedClasses((items) => items.map((item) => item.id === id ? { ...item, ...patch } : item))
  const updateClassDate = (id: string, index: number, value: string) => setExtractedClasses((items) => items.map((item) => item.id === id ? { ...item, dates: item.dates.map((date, dateIndex) => dateIndex === index ? value : date) } : item))
  const removeClassDate = (id: string, index: number) => setExtractedClasses((items) => items.map((item) => item.id === id ? { ...item, dates: item.dates.filter((_, dateIndex) => dateIndex !== index) } : item))

  const confirmImportedClasses = () => {
    if (!selectedExtractedClasses.length) return
    try {
      const normalized = normalizeScheduleClasses(selectedExtractedClasses.map((item) => ({ title: item.title, dayOfWeek: item.dayOfWeek, startTime: item.startTime, endTime: item.endTime, location: item.location, confidence: item.confidence, dates: item.dates })))
      onAddClasses(normalized.map((item, index) => ({ ...item, id: selectedExtractedClasses[index].id })), replaceLegacyImports)
      onClose()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Review the class names and times before adding them.')
    }
  }

  return <Dialog title="Import schedule" onClose={onClose} className="planner-dialog">
    <div className="planner-form">
      <div className="schedule-upload-area"><div><strong>Import your class schedule</strong><p>Upload a clear PDF or image. Timo will read it and show every class for your review before adding anything.</p></div><label className={`file-picker ${extracting ? 'file-picker-busy' : ''}`}><FileUp size={17} /><span>{extracting ? 'Reading schedule…' : fileName || 'Choose a schedule file'}</span><input type="file" accept="application/pdf,image/png,image/jpeg,image/webp,image/gif" disabled={extracting} onChange={(event) => { void handleScheduleUpload(event.target.files?.[0]); event.currentTarget.value = '' }} /></label>
        {extracting && <div className="upload-progress" role="status"><LoaderCircle size={16} className="spin-icon" />Reading class names, dates, times, and locations…</div>}
        {extractError && <div className="import-error" role="alert"><AlertTriangle size={16} /><span>{extractError}</span></div>}
        {extractedClasses.length > 0 && <div className="extraction-review"><div className="review-heading"><div><strong>Review extracted classes</strong><small>{new Set(extractedClasses.map((item) => item.title)).size} courses · {extractedClasses.length} time slots · {extractedClasses.reduce((count, item) => count + item.dates.length, 0)} dates</small></div><Badge tone="blue">Needs your confirmation</Badge></div>
          <p className="review-intro">Only dates listed in your file will be added. Review every course and its dates before saving.</p>
          <div className="extracted-class-list">{extractedClasses.map((item) => {
            const conflicts = extractedSchedule.conflicts.filter((entry) => entry.eventId.startsWith(`${item.id}-`))
            const orderedDates = item.dates.filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)).sort()
            return <article className="extracted-class-card" key={item.id}>
              <div className="extracted-class-top"><label className="include-class"><input type="checkbox" checked={item.include} onChange={(event) => updateExtractedClass(item.id, { include: event.target.checked })} /><span>Add</span></label><Badge tone={item.confidence >= 0.65 ? 'green' : 'medium'}>{Math.round(item.confidence * 100)}% confidence</Badge></div>
              <label className="field"><span>Course name</span><input value={item.title} onChange={(event) => updateExtractedClass(item.id, { title: event.target.value })} /></label>
              <div className="field-row"><label className="field"><span>Day</span><select value={item.dayOfWeek} onChange={(event) => updateExtractedClass(item.id, { dayOfWeek: event.target.value as ExtractedClass['dayOfWeek'] })}>{weekdays.map((day) => <option key={day}>{day}</option>)}</select></label><label className="field"><span>Location</span><input value={item.location ?? ''} onChange={(event) => updateExtractedClass(item.id, { location: event.target.value || null })} placeholder="Not listed" /></label></div>
              <div className="field-row"><label className="field"><span>Starts</span><input type="time" value={item.startTime} onChange={(event) => updateExtractedClass(item.id, { startTime: event.target.value })} /></label><label className="field"><span>Ends</span><input type="time" value={item.endTime} onChange={(event) => updateExtractedClass(item.id, { endTime: event.target.value })} /></label></div>
              <details className="class-date-details"><summary>{item.dates.length} meeting dates · {orderedDates.length ? formatDate(orderedDates[0], { year: 'numeric', month: 'short', day: 'numeric' }) : 'Check dates'} – {orderedDates.length ? formatDate(orderedDates.at(-1)!, { year: 'numeric', month: 'short', day: 'numeric' }) : 'Check dates'}</summary><div className="class-date-list">{item.dates.map((date, index) => <div className="class-date-row" key={`${item.id}-${index}`}><label className="field"><span>Date {index + 1} for {item.title}</span><input type="date" value={date} onChange={(event) => updateClassDate(item.id, index, event.target.value)} /></label><button type="button" className="button button-small button-secondary" disabled={item.dates.length === 1} onClick={() => removeClassDate(item.id, index)} aria-label={`Remove ${item.title} meeting on ${date}`}>Remove</button></div>)}<button type="button" className="button button-small button-secondary" onClick={() => updateExtractedClass(item.id, { dates: [...item.dates, isoDate(addDays(dateFromISO(orderedDates.at(-1) ?? isoDate(new Date())), 7))] })}>Add meeting date</button></div></details>
              {conflicts.length > 0 && <div className="class-conflict"><AlertTriangle size={15} /><span>{conflicts.slice(0, 3).map((conflict) => `${formatDate(conflict.date)} overlaps with ${conflict.withTitles.join(', ')}`).join('; ')}{conflicts.length > 3 ? `; and ${conflicts.length - 3} more conflict${conflicts.length === 4 ? '' : 's'}` : ''}. Adjust the time or leave this class unchecked.</span></div>}
            </article>
          })}</div>
          {selectedExtractedClasses.some((classItem) => extractedSchedule.conflicts.some((conflict) => conflict.eventId.startsWith(`${classItem.id}-`))) && <p className="warning-copy">Some selected classes overlap your saved schedule. Existing events will not be replaced; review the conflicts before confirming.</p>}
          {legacyImportedEvents.length > 0 && <label className="check-row"><input type="checkbox" checked={replaceLegacyImports} onChange={(event) => setReplaceLegacyImports(event.target.checked)} />Replace {legacyImportedEvents.length} older imported weekly sessions with these dated sessions</label>}
          <button type="button" className="button button-primary button-full" disabled={!selectedExtractedClasses.length} onClick={confirmImportedClasses}><Check size={16} />{replaceLegacyImports ? 'Replace old imports and add' : 'Add'} {selectedSessions} dated class {selectedSessions === 1 ? 'session' : 'sessions'} to calendar</button>
        </div>}
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button></div>
    </div>
  </Dialog>
}
