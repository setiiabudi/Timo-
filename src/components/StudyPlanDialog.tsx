import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CalendarPlus, CalendarRange, Check, Clock3, LoaderCircle, RefreshCw, Sparkles, Target } from 'lucide-react'
import type { CalendarEvent, LearningGoalProfile, LearningModule, Task, UserSettings } from '../domain/types'
import type { StudyPlanAiResult } from '../api/learning'
import { generateStudyPlan } from '../api/learning'
import { buildLearningStudyPlan, type StudyPlanItem, type StudyPlanResult } from '../domain/learning'
import { analyzeTaskPriority } from '../domain/priority'
import { addDays, dateFromISO, formatDate, isoDate, todayISO } from '../domain/dates'
import { Badge, Dialog, EmptyState } from './UI'

export function StudyPlanDialog({ goal, modules, progressById, tasks, events, settings, onClose, onAddPlan, onOpenSettings }: {
  goal: LearningGoalProfile; modules: LearningModule[]; progressById: Record<string, number>
  tasks: Task[]; events: CalendarEvent[]; settings: UserSettings
  onClose: () => void
  onAddPlan: (items: StudyPlanItem[]) => void
  onOpenSettings: () => void
}) {
  const [aiPlan, setAiPlan] = useState<StudyPlanAiResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  const context = useMemo(() => {
    const start = todayISO()
    const end = isoDate(addDays(dateFromISO(start), 7))
    const shareScheduleContext = settings.aiPrefs.allowScheduleContext
    const pendingTasks = shareScheduleContext ? tasks
      .filter((task) => task.status === 'pending')
      .sort((a, b) => a.deadline.localeCompare(b.deadline))
      .slice(0, 16)
      .map((task) => ({ title: task.title, deadline: task.deadline, priority: analyzeTaskPriority(task).level, estimatedMinutes: task.estimatedMinutes })) : []
    const upcomingEvents = shareScheduleContext ? events
      .filter((event) => event.date >= start && event.date <= end)
      .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`))
      .slice(0, 40)
      .map((event) => ({ title: event.title, date: event.date, startTime: event.startTime, endTime: event.endTime, type: event.type })) : []
    return {
      goal: { title: goal.title, purpose: goal.purpose, approach: goal.approach },
      modules: modules.map((module) => ({
        id: module.id, title: module.title, description: module.description,
        status: module.status, progress: progressById[module.id] ?? 0, estimatedMinutes: module.estimatedMinutes,
      })),
      tasks: pendingTasks,
      events: upcomingEvents,
      windowDays: 7,
      studyWindow: {
        start: settings.studyStart > settings.studyEnd ? '09:00' : settings.studyStart,
        end: settings.studyStart > settings.studyEnd ? '18:00' : settings.studyEnd,
      },
      preferences: {
        responseStyle: settings.aiPrefs.responseStyle,
        explanationLevel: settings.aiPrefs.explanationLevel,
      },
    }
  }, [goal, modules, progressById, tasks, events, settings])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    setAiPlan(null)
    void generateStudyPlan(context, controller.signal).then((result) => {
      setAiPlan(result)
    }).catch((requestError) => {
      if (requestError instanceof DOMException && requestError.name === 'AbortError') return
      setError(requestError instanceof Error ? requestError.message : 'The AI could not build a study plan. Please try again.')
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false)
    })
    return () => controller.abort()
  }, [context, retry])

  const plan = useMemo(() => aiPlan ? buildLearningStudyPlan({
    modules, tasks, events, settings, focus: aiPlan.focus,
    days: context.windowDays,
  }) : null, [aiPlan, modules, tasks, events, settings, context.windowDays])

  return <Dialog title="Smart study plan" onClose={onClose} className="study-plan-dialog">
    <div className="study-plan-body">
      <div className="study-plan-summary">
        <span className="study-plan-mark"><Sparkles size={20} /></span>
        <div><strong>AI-assisted time blocking</strong><p>Timo reads your real classes, deadlines, priorities, study hours, progress, and current modules. Nothing is added until you approve it.</p></div>
      </div>
      {loading && <div className="study-plan-loading" role="status"><LoaderCircle size={22} className="spin-icon" /><strong>Reviewing your week</strong><p>The AI is choosing what to focus on first. Timo will then place the blocks around your existing commitments.</p></div>}
      {error && !loading && <div className="study-plan-error">
        <div className="import-error" role="alert"><AlertTriangle size={16} /><span>{error}</span></div>
        <button type="button" className="button button-secondary" onClick={() => setRetry((value) => value + 1)}><RefreshCw size={16} />Try again</button>
      </div>}
      {aiPlan && plan && !loading && !error && <StudyPlanProposal plan={plan} strategy={aiPlan.strategy} settings={settings} onClose={onClose} onAddPlan={onAddPlan} onOpenSettings={onOpenSettings} />}
    </div>
  </Dialog>
}

function StudyPlanProposal({ plan, strategy, settings, onClose, onAddPlan, onOpenSettings }: {
  plan: StudyPlanResult; strategy: string; settings: UserSettings
  onClose: () => void
  onAddPlan: (items: StudyPlanItem[]) => void
  onOpenSettings: () => void
}) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set(plan.items.map((item) => item.id)))
  const selectedItems = plan.items.filter((item) => selected.has(item.id))
  const toggle = (id: string) => setSelected((current) => {
    const next = new Set(current)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })
  const grouped = plan.items.reduce<Record<string, StudyPlanItem[]>>((groups, item) => {
    groups[item.date] = [...(groups[item.date] ?? []), item]
    return groups
  }, {})
  return <>
    <div className="study-plan-strategy"><Sparkles size={15} /><p>{strategy}</p></div>
    <div className="study-plan-facts">
      <div><CalendarRange size={16} /><span>Next {plan.windowDays} days</span></div>
      <div><Clock3 size={16} /><span>{settings.studyStart}–{settings.studyEnd} study hours</span></div>
      {plan.nextDeadline && <div><Target size={16} /><span>Next deadline: {plan.nextDeadline.title} · {formatDate(plan.nextDeadline.date, { month: 'short', day: 'numeric' })}</span></div>}
    </div>
    {plan.items.length === 0 ? <EmptyState icon={<CalendarRange size={21} />} title="No free study slots found" detail="Your calendar or study hours leave no room in the next few days. Adjust your preferred study hours in Settings, then try again." action={<button type="button" className="button button-secondary" onClick={onOpenSettings}>Open study settings</button>} /> : <>
      <div className="study-plan-notice"><Check size={15} /><span>Review the proposal below. Uncheck anything you do not want to add.</span></div>
      <div className="study-plan-groups">{Object.entries(grouped).map(([date, items]) => <section key={date}><h3>{formatDate(date, { weekday: 'long', month: 'short', day: 'numeric' })}</h3><ul>{items.map((item) => <li key={item.id} className={selected.has(item.id) ? 'selected' : ''}>
        <label className="study-plan-check"><input type="checkbox" checked={selected.has(item.id)} onChange={() => toggle(item.id)} aria-label={`Include ${item.title} on ${formatDate(date)}`} /></label>
        <div className="study-plan-item-main"><div><strong>{item.title}</strong><Badge tone={item.source === 'learning' ? 'blue' : 'medium'}>{item.source === 'learning' ? 'Learning' : 'Task'}</Badge></div><small>{item.startTime}–{item.endTime} · {item.minutes} min</small><p>{item.reason}</p></div>
      </li>)}</ul></section>)}</div>
      {plan.skippedModuleIds.length > 0 && <div className="study-plan-warning"><AlertTriangle size={15} /><span>{plan.skippedModuleIds.length} learning module{plan.skippedModuleIds.length === 1 ? '' : 's'} could not fit before urgent work. Free up time or shorten your task blocks when you can.</span></div>}
      <div className="dialog-actions"><button type="button" className="button button-secondary" onClick={onClose}>Not now</button><button type="button" className="button button-primary" disabled={!selectedItems.length} onClick={() => { onAddPlan(selectedItems); onClose() }}><CalendarPlus size={16} />Add {selectedItems.length} session{selectedItems.length === 1 ? '' : 's'} to calendar</button></div>
    </>}
  </>
}
