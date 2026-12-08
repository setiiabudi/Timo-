import { useMemo, useState } from 'react'
import { CalendarClock, Check, CirclePlus, Clock3, Pencil, Sparkles, Trash2 } from 'lucide-react'
import { availableStudyMinutes, analyzeTaskPriority, rankTasks } from '../domain/priority'
import { formatDate, formatClock, todayISO } from '../domain/dates'
import { buildScheduleSuggestions } from '../domain/planner'
import type { CalendarEvent, ChecklistItem, Task, UserSettings, WorkSession } from '../domain/types'
import { Badge, Dialog } from './UI'

export function TaskDetail({ task, tasks, events, settings, onClose, onEdit, onDelete, onToggle, onChecklist, onSessions }: {
  task: Task; tasks: Task[]; events: CalendarEvent[]; settings: UserSettings; onClose: () => void
  onEdit: () => void; onDelete: () => void; onToggle: () => void
  onChecklist: (items: ChecklistItem[]) => void; onSessions: (sessions: WorkSession[]) => void
}) {
  const [newItem, setNewItem] = useState('')
  const [previewPlan, setPreviewPlan] = useState(false)
  const [removedIds, setRemovedIds] = useState<string[]>([])
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [editingSession, setEditingSession] = useState<string | null>(null)
  const analysis = rankTasks(tasks, new Date(), availableStudyMinutes(settings.studyStart, settings.studyEnd)).find((item) => item.id === task.id)?.analysis ?? analyzeTaskPriority(task)
  const plan = useMemo(() => buildScheduleSuggestions({
    tasks: [{ id: task.id, title: task.title, deadline: task.deadline, estimatedMinutes: task.estimatedMinutes, priority: analysis.level }],
    events: [...events, ...tasks.flatMap((item) => item.sessions.map((session) => ({ date: session.date, startTime: session.startTime, endTime: session.endTime, title: session.title })))],
    startDate: todayISO(), endDate: task.deadline.slice(0, 10), dayStart: settings.studyStart, dayEnd: settings.studyEnd, breakMinutes: settings.breakMinutes,
  }), [analysis.level, events, settings, task, tasks])
  const suggestions = plan.suggestions.filter((item) => !removedIds.includes(item.id))
  const suggestChecklist = () => {
    const fromDescription = task.description.split(/[\n.!?]+/).map((part) => part.trim()).filter((part) => part.length > 8).slice(0, 5)
    const steps = fromDescription.length > 1 ? fromDescription : ['Review the task instructions', 'Break the work into focused steps', 'Complete a first pass', 'Review your work before the deadline']
    onChecklist([...task.checklist, ...steps.map((title, index) => ({ id: `suggest-${Date.now()}-${index}`, title, completed: false }))])
  }

  return <Dialog title="Task details" onClose={onClose} className="detail-dialog">
    <div className="task-detail">
      <div className="detail-title-row"><div><div className="eyebrow">{task.subject || 'Personal task'}</div><h3>{task.title}</h3></div><Badge tone={analysis.level.toLowerCase() as 'high' | 'medium' | 'low'}>{analysis.level} priority</Badge></div>
      <div className="detail-facts"><span><CalendarClock size={16} /> Due {formatDate(task.deadline, { weekday: 'short', month: 'short', day: 'numeric' })} at {formatClock(task.deadline.slice(11, 16))}</span><span><Clock3 size={16} /> {Math.floor(task.estimatedMinutes / 60)}h {task.estimatedMinutes % 60}m estimated</span><span>Difficulty: {task.difficulty}</span></div>
      {task.description && <p className="detail-description">{task.description}</p>}
      {task.attachment && <a className="attachment-link" href={task.attachment.dataUrl} download={task.attachment.name}>{task.attachment.name}</a>}
      <section className="analysis-panel"><div className="analysis-icon">✦</div><div><strong>Why this priority</strong><p>{analysis.reason}</p><p className="analysis-plan-hint">Suggested start: {suggestions[0] ? `${formatDate(suggestions[0].date)} at ${formatClock(suggestions[0].startTime)}` : settings.studyStart}. Break the work into focused sessions.</p></div></section>
      <section className="detail-section"><div className="section-title"><h3>My checklist</h3><span className="subtle-copy">{task.checklist.filter((item) => item.completed).length}/{task.checklist.length} done</span></div>
        <form className="checklist-add" onSubmit={(event) => { event.preventDefault(); if (!newItem.trim()) return; onChecklist([...task.checklist, { id: `check-${Date.now()}`, title: newItem.trim(), completed: false }]); setNewItem('') }}><input aria-label="New checklist item" value={newItem} onChange={(event) => setNewItem(event.target.value)} placeholder="Add a step..." /><button className="icon-button" aria-label="Add checklist item"><CirclePlus size={19} /></button></form>
        {task.checklist.length > 0 ? <ul className="checklist-list">{task.checklist.map((item) => <li key={item.id}><label><input type="checkbox" checked={item.completed} onChange={() => onChecklist(task.checklist.map((step) => step.id === item.id ? { ...step, completed: !step.completed } : step))} /><span className="sr-only">Complete {item.title}</span></label><input className="checklist-title" aria-label={`Checklist item: ${item.title}`} value={item.title} onChange={(event) => onChecklist(task.checklist.map((step) => step.id === item.id ? { ...step, title: event.target.value } : step))} /><button className="icon-button small-icon" aria-label={`Remove ${item.title}`} onClick={() => onChecklist(task.checklist.filter((step) => step.id !== item.id))}><Trash2 size={14} /></button></li>)}</ul> : <p className="muted-copy">Break this task into smaller steps as you go.</p>}
        <div className="suggest-checklist-row"><button className="text-action" onClick={suggestChecklist}><Sparkles size={15} />Suggest steps</button><small>Local template · no AI provider connected</small></div>
      </section>
      <section className="detail-section"><div className="section-title"><h3>Scheduled work</h3><span className="subtle-copy">{task.sessions.length} sessions</span></div>
        {task.sessions.length ? <ul className="session-list">{task.sessions.map((session) => <li key={session.id}>
          {editingSession === session.id ? <div className="session-edit"><input aria-label="Session date" type="date" defaultValue={session.date} onBlur={(event) => onSessions(task.sessions.map((item) => item.id === session.id ? { ...item, date: event.target.value } : item))} /><input aria-label="Session start time" type="time" defaultValue={session.startTime} onBlur={(event) => onSessions(task.sessions.map((item) => item.id === session.id ? { ...item, startTime: event.target.value } : item))} /><input aria-label="Session end time" type="time" defaultValue={session.endTime} onBlur={(event) => onSessions(task.sessions.map((item) => item.id === session.id ? { ...item, endTime: event.target.value } : item))} /><button className="text-action" onClick={() => setEditingSession(null)}>Done</button></div> : <><span><strong>{formatDate(session.date)}</strong><small>{formatClock(session.startTime)}–{formatClock(session.endTime)}</small></span><div className="session-actions"><button className="icon-button small-icon" aria-label={`Edit session on ${formatDate(session.date)}`} onClick={() => setEditingSession(session.id)}><Pencil size={14} /></button><button className="icon-button small-icon" aria-label={`Delete session on ${formatDate(session.date)}`} onClick={() => onSessions(task.sessions.filter((item) => item.id !== session.id))}><Trash2 size={14} /></button></div></>}
        </li>)}</ul> : <p className="muted-copy">No work sessions yet. Plan a few focused blocks around your schedule.</p>}
        <button className="button button-secondary plan-button" onClick={() => { setPreviewPlan((value) => !value); setRemovedIds([]) }}><CalendarClock size={17} />{previewPlan ? 'Hide plan' : 'Plan my work'}</button>
        {previewPlan && <div className="plan-preview"><strong>Suggested sessions</strong>{suggestions.length ? <ul>{suggestions.map((item) => <li key={item.id}><span>{formatDate(item.date)} · {formatClock(item.startTime)}–{formatClock(item.endTime)}</span><button className="text-action" onClick={() => setRemovedIds([...removedIds, item.id])}>Remove</button></li>)}</ul> : <p>{plan.unallocatedTaskIds.length ? 'There is not enough open time before this deadline. Try adjusting your preferred hours.' : 'No sessions fit this date range with your current preferences.'}</p>}
          {plan.unallocatedTaskIds.length > 0 && suggestions.length > 0 && <p className="warning-copy">Some work could not fit before the deadline. Your existing commitments were kept.</p>}
          {suggestions.length > 0 && <button className="button button-primary button-full" onClick={() => { onSessions([...task.sessions, ...suggestions.map((item) => ({ id: item.id, date: item.date, startTime: item.startTime, endTime: item.endTime, title: task.title }))]); setPreviewPlan(false) }}>Add {suggestions.length} sessions to my calendar</button>}
        </div>}
      </section>
      {confirmDelete ? <div className="confirm-delete"><strong>Delete “{task.title}”?</strong><p>This task and its checklist will be removed.</p><div><button className="button button-secondary" onClick={() => setConfirmDelete(false)}>Keep task</button><button className="button button-danger" onClick={onDelete}>Delete task</button></div></div> : <div className="dialog-actions task-detail-actions"><button className="button button-danger-quiet" onClick={() => setConfirmDelete(true)}><Trash2 size={16} />Delete</button><button className="button button-secondary" onClick={onEdit}><Pencil size={16} />Edit task</button><button className="button button-primary" onClick={onToggle}><Check size={17} />{task.status === 'completed' ? 'Mark pending' : 'Mark completed'}</button></div>}
    </div>
  </Dialog>
}
