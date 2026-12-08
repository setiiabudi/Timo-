import { ChevronRight, Clock3 } from 'lucide-react'
import { CalendarGlyph } from './CalendarGlyph'
import { analyzeTaskPriority, formatLateness } from '../domain/priority'
import { formatDate } from '../domain/dates'
import type { PriorityResult } from '../domain/priority'
import type { Task } from '../domain/types'
import { Badge } from './UI'

export function TaskCard({ task, analysis: suppliedAnalysis, showPriorityBadge = true, onOpen, onToggle }: {
  task: Task; analysis?: PriorityResult; showPriorityBadge?: boolean; onOpen: () => void; onToggle: () => void
}) {
  const analysis = suppliedAnalysis ?? (showPriorityBadge ? analyzeTaskPriority(task) : undefined)
  const overdue = task.status === 'pending' && new Date(task.deadline) < new Date()
  const late = task.completedAt ? formatLateness(task.deadline, task.completedAt) : undefined
  return <article className={`task-card ${overdue ? 'task-overdue' : ''} ${task.status === 'completed' ? 'task-completed' : ''}`}>
    <label className="task-check-label" aria-label={`${task.status === 'completed' ? 'Reopen' : 'Complete'} ${task.title}`}>
      <input type="checkbox" checked={task.status === 'completed'} onChange={onToggle} />
    </label>
    <button className="task-card-open" onClick={onOpen}>
      <span className="task-card-main"><strong>{task.title}</strong><span className="task-card-meta"><span>{task.subject || 'Personal task'}</span><i>·</i><span><CalendarGlyph size={13} />{formatDate(task.deadline, { month: 'short', day: 'numeric' })}</span><i>·</i><span><Clock3 size={13} />{task.estimatedMinutes >= 60 ? `${Math.floor(task.estimatedMinutes / 60)}h${task.estimatedMinutes % 60 ? ` ${task.estimatedMinutes % 60}m` : ''}` : `${task.estimatedMinutes}m`}</span></span>
        {late && <small className="late-copy">{late}</small>}
      </span>
      <span className="task-card-end">{overdue ? <Badge tone="red">Overdue</Badge> : analysis ? <Badge tone={analysis.level.toLowerCase() as 'high' | 'medium' | 'low'}>{analysis.level}</Badge> : null}<ChevronRight size={18} /></span>
    </button>
  </article>
}
