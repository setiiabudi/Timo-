import { useMemo, useState } from 'react'
import { AlertTriangle, CalendarClock, Check, FileUp, LoaderCircle, Plus, Sparkles, Trash2 } from 'lucide-react'
import { addDays, dateFromISO, formatDate, isoDate } from '../domain/dates'
import { availableStudyMinutes, rankTasks } from '../domain/priority'
import { buildScheduleSuggestions, type ScheduleSuggestion } from '../domain/planner'
import { createScheduledClassEvents, isLegacyImportedClass, normalizeScheduleClasses, type ExtractedClass, weekdays } from '../domain/schedule-import'
import { extractScheduleClasses } from '../api/schedule'
import type { CalendarEvent, TimoData } from '../domain/types'
import { Badge, Dialog } from './UI'

interface ClassForReview extends ExtractedClass { include: boolean }

export function PlannerDialog({ data, onClose, onConfirm, onAddClass, onAddClasses }: {
  data: TimoData; onClose: () => void; onConfirm: (items: ScheduleSuggestion[]) => void; onAddClass: () => void
  onAddClasses: (classes: ExtractedClass[], replaceLegacyImports: boolean) => void
}) {
  const [startDate, setStartDate] = useState(isoDate(new Date()))
  const [endDate, setEndDate] = useState(isoDate(addDays(new Date(), 5)))
  const [dayStart, setDayStart] = useState(data.settings.studyStart)
  const [dayEnd, setDayEnd] = useState(data.settings.studyEnd)
  const [breakMinutes, setBreakMinutes] = useState(String(data.settings.breakMinutes))
  const [activities, setActivities] = useState('')
  const [learningGoal, setLearningGoal] = useState(data.settings.learningGoal)
  const [fileName, setFileName] = useState('')
  const [extracting, setExtracting] = useState(false)
  const [extractError, setExtractError] = useState('')
  const [extractedClasses, setExtractedClasses] = useState<ClassForReview[]>([])
  const [replaceLegacyImports, setReplaceLegacyImports] = useState(false)
  const [proposal, setProposal] = useState<ScheduleSuggestion[]>([])
  const [unallocated, setUnallocated] = useState<string[]>([])
  const [generated, setGenerated] = useState(false)
  const [error, setError] = useState('')
  const taskById = new Map(data.tasks.map((task) => [task.id, task]))
  const rankedTasks = rankTasks(data.tasks, new Date(), availableStudyMinutes(data.settings.studyStart, data.settings.studyEnd))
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

  const generate = () => {
    if (startDate < isoDate(new Date()) || endDate < startDate || dayEnd <= dayStart) { setError('Choose a current or future date range and valid working hours.'); return }
    const custom = activities.split(/[\n,]/).map((title) => title.trim()).filter(Boolean).map((title, index) => ({ id: `activity-${index}`, title, deadline: `${endDate}T23:59`, estimatedMinutes: 60, priority: 'Medium' as const }))
    const learning = learningGoal.trim() ? [{ id: 'learning-goal', title: `Learn: ${learningGoal.trim()}`, deadline: `${endDate}T23:59`, estimatedMinutes: 60, priority: 'Medium' as const }] : []
    const result = buildScheduleSuggestions({
      tasks: [...rankedTasks.map((task) => ({ id: task.id, title: task.title, deadline: task.deadline, estimatedMinutes: task.estimatedMinutes, priority: task.analysis.level })), ...custom, ...learning],
      events: [...data.events, ...data.tasks.flatMap((task) => task.sessions.map((session): CalendarEvent => ({ id: session.id, date: session.date, title: session.title, startTime: session.startTime, endTime: session.endTime, type: 'Study', description: '', reminder: '' })))],
      startDate, endDate, dayStart, dayEnd, breakMinutes: Number(breakMinutes) || 0,
    })
    setProposal(result.suggestions); setUnallocated(result.unallocatedTaskIds); setGenerated(true); setError('')
  }

  const confirmImportedClasses = () => {
    if (!selectedExtractedClasses.length) return
    try {
      const normalized = normalizeScheduleClasses(selectedExtractedClasses.map((item) => ({ title: item.title, dayOfWeek: item.dayOfWeek, startTime: item.startTime, endTime: item.endTime, location: item.location, confidence: item.confidence, dates: item.dates })))
      onAddClasses(normalized.map((item, index) => ({ ...item, id: selectedExtractedClasses[index].id })), replaceLegacyImports)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Review the class names and times before adding them.')
    }
  }

  const updateProposal = (id: string, key: 'date' | 'startTime' | 'endTime', value: string) => setProposal((items) => items.map((item) => {
    if (item.id !== id) return item
    const next = { ...item, [key]: value }
    if (key === 'startTime') next.endTime = item.endTime
    return { ...next, durationMinutes: Math.max(0, (Number(next.endTime.slice(0, 2)) * 60 + Number(next.endTime.slice(3, 5))) - (Number(next.startTime.slice(0, 2)) * 60 + Number(next.startTime.slice(3, 5)))) }
  }))

  return <Dialog title="Plan my schedule" onClose={onClose} className="planner-dialog">
    {!generated ? <div className="planner-form">
      <div className="planner-intro"><span className="insight-bulb"><Sparkles size={18} /></span><p>Suggestions use your saved deadlines, task estimates, calendar commitments, and study hours. Review everything before it reaches your calendar.</p></div>
      <div className="field-row"><label className="field"><span>From</span><input type="date" min={isoDate(new Date())} value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label><label className="field"><span>Through</span><input type="date" min={startDate} value={endDate} onChange={(event) => setEndDate(event.target.value)} /></label></div>
      <div className="field-row"><label className="field"><span>Available from</span><input type="time" value={dayStart} onChange={(event) => setDayStart(event.target.value)} /></label><label className="field"><span>Available until</span><input type="time" value={dayEnd} onChange={(event) => setDayEnd(event.target.value)} /></label></div>
      <label className="field"><span>Things you want to do <small>Optional · one activity per line</small></span><textarea rows={2} value={activities} onChange={(event) => setActivities(event.target.value)} placeholder="Review lecture notes, Work on portfolio..." /></label>
      <label className="field"><span>Learning goal <small>Optional</small></span><input value={learningGoal} onChange={(event) => setLearningGoal(event.target.value)} placeholder="e.g. Practice conversational Japanese" /></label>
      <label className="field"><span>Break between work sessions</span><select value={breakMinutes} onChange={(event) => setBreakMinutes(event.target.value)}><option value="5">5 minutes</option><option value="10">10 minutes</option><option value="15">15 minutes</option><option value="20">20 minutes</option><option value="30">30 minutes</option></select></label>
      <div className="schedule-upload-area"><div><strong>Import your class schedule</strong><p>Upload a clear PDF or image. Timo will read it and show every class for your review before adding anything.</p></div><label className={`file-picker ${extracting ? 'file-picker-busy' : ''}`}><FileUp size={17} /><span>{extracting ? 'Reading schedule…' : fileName || 'Choose a schedule file'}</span><input type="file" accept="application/pdf,image/png,image/jpeg,image/webp,image/gif" disabled={extracting} onChange={(event) => { void handleScheduleUpload(event.target.files?.[0]); event.currentTarget.value = '' }} /></label>
        {extracting && <div className="upload-progress" role="status"><LoaderCircle size={16} className="spin-icon" />Reading class names, dates, times, and locations…</div>}
        {extractError && <div className="import-error" role="alert"><AlertTriangle size={16} /><span>{extractError}</span></div>}
        {extractedClasses.length > 0 && <div className="extraction-review"><div className="review-heading"><div><strong>Review extracted classes</strong><small>{new Set(extractedClasses.map((item) => item.title)).size} courses · {extractedClasses.length} time slots · {extractedClasses.reduce((count, item) => count + item.dates.length, 0)} dates</small></div><Badge tone="blue">Needs your confirmation</Badge></div>
          <p className="review-intro">Only dates listed in your file will be added. The “From” and “Through” dates above are for study proposals, not imported classes. Review every course and its dates before saving.</p>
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
          <button className="button button-primary button-full" disabled={!selectedExtractedClasses.length} onClick={confirmImportedClasses}><Check size={16} />{replaceLegacyImports ? 'Replace old imports and add' : 'Add'} {selectedSessions} dated class {selectedSessions === 1 ? 'session' : 'sessions'} to calendar</button>
        </div>}
        <button className="text-action manual-class-action" onClick={onAddClass}><Plus size={15} />Enter a class manually instead</button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button className="button button-secondary" onClick={onClose}>Cancel</button><button className="button button-primary" onClick={generate}><Sparkles size={16} />Build a proposal</button></div>
    </div> : <div className="proposal-view"><div className="proposal-summary"><span className="insight-bulb"><CalendarClock size={18} /></span><div><strong>{proposal.length} suggested work blocks</strong><p>Existing commitments remain in place. Nothing is added until you confirm.</p></div></div>
      {proposal.length ? <ul className="proposal-list">{proposal.map((item) => <li key={item.id}><div className="proposal-title"><strong>{item.title}</strong><small>{taskById.has(item.taskId) ? taskById.get(item.taskId)?.subject || 'Study session' : 'Personal study goal'}</small></div><label><span className="sr-only">Date for {item.title}</span><input type="date" value={item.date} onChange={(event) => updateProposal(item.id, 'date', event.target.value)} /></label><label><span className="sr-only">Start time for {item.title}</span><input type="time" value={item.startTime} onChange={(event) => updateProposal(item.id, 'startTime', event.target.value)} /></label><label><span className="sr-only">End time for {item.title}</span><input type="time" value={item.endTime} onChange={(event) => updateProposal(item.id, 'endTime', event.target.value)} /></label><button className="icon-button" aria-label={`Remove ${item.title} suggestion`} onClick={() => setProposal((items) => items.filter((entry) => entry.id !== item.id))}><Trash2 size={16} /></button></li>)}</ul> : <p className="muted-copy">No open time was found for these commitments. Widen your date range or adjust your available hours.</p>}
      {unallocated.length > 0 && <p className="warning-copy">Some work could not fit before its deadline. Review your open hours or add another day.</p>}
      <div className="proposal-actions"><button className="button button-secondary" onClick={() => setGenerated(false)}>Edit preferences</button><button className="button button-secondary" onClick={generate}>Regenerate</button><button className="button button-primary" disabled={!proposal.length || proposal.some((item) => item.endTime <= item.startTime)} onClick={() => onConfirm(proposal)}>Add to calendar</button></div>
    </div>}
  </Dialog>
}
