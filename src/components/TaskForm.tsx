import { useState } from 'react'
import { addDays, isoDate } from '../domain/dates'
import { estimateTaskDuration } from '../domain/priority'
import type { Difficulty, Task } from '../domain/types'
import { Dialog } from './UI'

const newId = () => globalThis.crypto?.randomUUID?.() ?? `task-${Date.now()}`

export function TaskForm({ task, onClose, onSave }: { task?: Task; onClose: () => void; onSave: (task: Task) => void }) {
  const tomorrow = addDays(new Date(), 1)
  const [title, setTitle] = useState(task?.title ?? '')
  const [subject, setSubject] = useState(task?.subject ?? '')
  const [description, setDescription] = useState(task?.description ?? '')
  const [date, setDate] = useState(task?.deadline.slice(0, 10) ?? isoDate(tomorrow))
  const [time, setTime] = useState(task?.deadline.slice(11, 16) ?? '17:00')
  const [duration, setDuration] = useState(task ? String(task.estimatedMinutes) : '')
  const [difficulty, setDifficulty] = useState<Difficulty>(task?.difficulty ?? 'Medium')
  const [importance, setImportance] = useState(String(task?.importance ?? 0))
  const [error, setError] = useState('')

  return <Dialog title={task ? 'Edit task' : 'Add a task'} onClose={onClose} className="form-dialog">
    <form className="form-stack" onSubmit={(event) => {
      event.preventDefault()
      const minutes = duration.trim() ? Number(duration) : estimateTaskDuration(title, description, difficulty)
      if (!title.trim() || !date || !time || !Number.isFinite(minutes) || minutes < 15) { setError('Add a task name, deadline, and an estimate of at least 15 minutes.'); return }
      const deadline = `${date}T${time}`
      onSave({
        id: task?.id ?? newId(), title: title.trim(), subject: subject.trim(), description: description.trim(), deadline,
        estimatedMinutes: minutes, difficulty, importance: Math.max(0, Math.min(100, Number(importance) || 0)),
        createdAt: task?.createdAt ?? new Date().toISOString(), status: task?.status ?? 'pending', completedAt: task?.completedAt,
        checklist: task?.checklist ?? [], sessions: task?.sessions ?? [], attachment: task?.attachment,
      })
    }}>
      <label className="field"><span>Task name <b>*</b></span><input autoFocus required value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Prepare for a biology lab" /></label>
      <label className="field"><span>Subject / course <small>Optional</small></span><input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="e.g. Biology 101" /></label>
      <div className="field-row"><label className="field"><span>Deadline date <b>*</b></span><input type="date" required value={date} onChange={(event) => setDate(event.target.value)} /></label><label className="field"><span>Deadline time <b>*</b></span><input type="time" required value={time} onChange={(event) => setTime(event.target.value)} /></label></div>
      <label className="field"><span>Description <small>Optional</small></span><textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What needs to get done? Add any instructions or context." /></label>
      <div className="field-row"><label className="field"><span>Estimated time <small>Leave blank for a quick editable estimate</small></span><div className="input-suffix"><input inputMode="numeric" type="number" min="15" step="15" value={duration} onChange={(event) => setDuration(event.target.value)} placeholder="Auto" /><span>minutes</span></div></label><label className="field"><span>Difficulty</span><select value={difficulty} onChange={(event) => setDifficulty(event.target.value as Difficulty)}><option>Easy</option><option>Medium</option><option>Hard</option></select></label></div>
      <label className="field"><span>Importance <small>Optional · grade weight in %</small></span><div className="input-suffix"><input type="number" min="0" max="100" value={importance} onChange={(event) => setImportance(event.target.value)} placeholder="0" /><span>%</span></div></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button className="button button-secondary" type="button" onClick={onClose}>Cancel</button><button className="button button-primary" type="submit">{task ? 'Save changes' : 'Add task'}</button></div>
    </form>
  </Dialog>
}
