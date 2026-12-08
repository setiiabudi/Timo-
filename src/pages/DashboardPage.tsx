import { useState } from 'react'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { CalendarGlyph } from '../components/CalendarGlyph'
import { DashboardArtIcon } from '../components/DashboardArtIcon'
import type { CalendarEvent, TimoData, Task } from '../domain/types'
import { currentHourInTimezone, formatClock, formatDate, formatLongDate, todayISO, weekdayShortLabels } from '../domain/dates'
import { localizedGreeting } from '../domain/greeting'
import { getAppCopy } from '../domain/i18n'
import { learningDashboardState } from '../domain/learning-progress'
import { analyzeTaskPriority, availableStudyMinutes, rankTasks } from '../domain/priority'
import { MonthGrid } from '../components/MonthGrid'
import { ExpenseLegend, ExpensePie } from '../components/ExpensePie'
import { HeroWaves } from '../components/HeroWaves'
import { TaskCard } from '../components/TaskCard'
import { Badge, Card, SectionTitle } from '../components/UI'
import type { PageKey } from '../components/AppShell'

const money = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })
const categoryColor = (type: string) => `event-${type.toLowerCase()}`

export function DashboardPage({ data, onNavigate, onOpenTask, onOpenEvent, onToggleTask }: {
  data: TimoData; onNavigate: (page: PageKey) => void; onOpenTask: (task: Task) => void
  onOpenEvent: (event: CalendarEvent) => void; onToggleTask: (task: Task) => void
}) {
  const [selectedDate, setSelectedDate] = useState(() => todayISO())
  const [month, setMonth] = useState(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1) })
  const copy = getAppCopy(data.settings.language)
  const greeting = localizedGreeting(currentHourInTimezone(), data.settings.language)
  const firstName = data.settings.displayName.trim().split(/\s+/)[0]
  const autoPriority = data.settings.aiPrefs.autoTaskPriorityAnalysis
  const hasPersonalData = data.tasks.length + data.events.length + data.learningPath.length + data.expenses.length > 0
  const overdue = data.tasks.filter((task) => task.status === 'pending' && new Date(task.deadline).getTime() < Date.now())
  const dueSoon = data.tasks.filter((task) => task.status === 'pending' && new Date(task.deadline).getTime() - Date.now() >= 0 && new Date(task.deadline).getTime() - Date.now() < 72 * 60 * 60 * 1000)
  const isId = data.settings.language === 'id'
  const insight = overdue.length
    ? (isId ? `Kamu punya ${overdue.length} tugas terlambat. Mulai dari ${overdue[0].title}, lalu susun sisanya.` : `You have ${overdue.length} overdue ${overdue.length === 1 ? 'task' : 'tasks'}. Start with ${overdue[0].title}, then we’ll help you plan the rest.`)
    : dueSoon.length
      ? (isId ? `Ada ${dueSoon.length} tenggat mendekat. Fokus sebentar di ${dueSoon[0].title} agar tetap terkejar.` : `You have ${dueSoon.length} upcoming ${dueSoon.length === 1 ? 'deadline' : 'deadlines'}. A little focused time on ${dueSoon[0].title} will help you stay ahead.`)
      : !hasPersonalData
        ? (isId ? 'Tambahkan tugas atau tujuan belajar pertamamu dan Timo akan membantu menyusun harimu.' : 'Add your first task or learning goal and Timo will help you build a balanced day.')
        : data.tasks.some((task) => task.status === 'pending')
          ? (isId ? 'Ada ruang untuk progres yang stabil hari ini. Pilih satu prioritas dan fokuskan waktumu.' : 'You have room to make steady progress today. Pick one priority and give it your focus.')
          : (isId ? 'Semua sudah selesai. Gunakan waktu luang untuk mengeksplorasi hal baru.' : 'You’re all caught up. Use a free moment to explore something new.')
  const robotInsight = overdue.length
    ? (isId ? `Mulai dari ${overdue[0].title} dan kita atur sisanya.` : `Start with ${overdue[0].title} and we’ll help you plan the rest.`)
    : dueSoon.length
      ? (isId ? `Fokus pada ${dueSoon[0].title} agar selalu selangkah lebih maju.` : `Focus on ${dueSoon[0].title} to stay ahead of your deadlines.`)
      : !hasPersonalData
        ? (isId ? 'Tambahkan tugas, kelas, atau tujuan belajar untuk mulai merencanakan harimu.' : 'Add a task, class, or learning goal to start planning your day with Timo.')
        : (isId ? 'Kamu sudah di jalur yang tepat. Terus lanjutkan targetmu!' : 'You’re on track. Keep going with your goals.')
  const activities = data.events.filter((event) => event.date === selectedDate).sort((a, b) => a.startTime.localeCompare(b.startTime))
  const deadlines = data.settings.calendarPrefs.showTaskDeadlines
    ? data.tasks.filter((task) => task.status === 'pending' && task.deadline.slice(0, 10) === selectedDate)
    : []
  const schedule = [...activities, ...deadlines.map((task) => ({ id: `deadline-${task.id}`, title: task.title, date: selectedDate, startTime: task.deadline.slice(11, 16), endTime: task.deadline.slice(11, 16), type: 'Task' as const, description: '', reminder: '', taskId: task.id }))].sort((a, b) => a.startTime.localeCompare(b.startTime))
  const selectedExpenses = data.expenses.filter((expense) => expense.date === selectedDate)
  const total = selectedExpenses.reduce((sum, expense) => sum + expense.amount, 0)
  const priorityTasks = autoPriority
    ? rankTasks(data.tasks, new Date(), availableStudyMinutes(data.settings.studyStart, data.settings.studyEnd)).slice(0, 3)
    : data.tasks.filter((task) => task.status === 'pending').sort((a, b) => a.deadline.localeCompare(b.deadline)).slice(0, 3).map((task) => ({ ...task, analysis: undefined }))
  const learning = learningDashboardState(data.learningPath, data.learningMaterials, data.practiceAttempts)
  const activityDates = new Set([
    ...data.events.map((event) => event.date),
    ...(data.settings.calendarPrefs.showTaskDeadlines ? data.tasks.filter((task) => task.status === 'pending').map((task) => task.deadline.slice(0, 10)) : []),
    ...data.expenses.map((expense) => expense.date),
  ])
  const weekLabels = weekdayShortLabels(data.settings.weekStartsOn, data.settings.language).map((label) => label.toUpperCase())

  return <div className="dashboard-page">
    <section className="welcome-row"><HeroWaves /><div className="welcome-copy"><h1>{greeting}{firstName ? `, ${firstName}` : ''}! <span aria-hidden="true">👋</span></h1><p className="welcome-subtitle">{copy.dashboard.subtitle}</p><p className="welcome-date">{formatDate(new Date(), { weekday: 'long', month: 'long', day: 'numeric' })}</p></div><div className="welcome-art" aria-hidden="true"><img src="/images/dashboard-mascot-cutout.png" alt="" /><div className="mascot-bubble">{robotInsight}</div></div></section>
    <section className="insight-banner"><div className="insight-bulb"><DashboardArtIcon kind="insight" size={34} /></div><div className="insight-copy"><strong>{copy.dashboard.dailyInsight}</strong><p>{insight}</p><small>{copy.dashboard.ruleBasedSuggestion}</small></div><ArrowRight className="insight-arrow" size={21} aria-hidden="true" /></section>
    <div className="dashboard-grid">
      <div className="dashboard-left">
        <Card className="dashboard-calendar-card"><MonthGrid month={month} selectedDate={selectedDate} activityDates={activityDates} compact weekStartsOn={data.settings.weekStartsOn} weekdayLabels={weekLabels} onMonthChange={setMonth} onSelectDate={setSelectedDate} />
          <div className="selected-schedule"><div className="selected-schedule-heading"><div><h3>{formatLongDate(selectedDate)}</h3><span>{selectedDate === todayISO() ? copy.dashboard.todaysActivities : copy.dashboard.activities}</span></div></div>
            {schedule.length ? <ul className="dashboard-timeline-list">{schedule.map((item) => {
              const linkedTask = item.taskId ? data.tasks.find((task) => task.id === item.taskId) : undefined
              const priority = linkedTask && autoPriority ? analyzeTaskPriority(linkedTask).level : undefined
              return <li key={item.id}><span className={`timeline-dot ${categoryColor(item.type)}`} /><button className="dashboard-timeline-event" onClick={() => linkedTask ? onOpenTask(linkedTask) : onOpenEvent(item)}><strong>{item.title}</strong></button><span className="dashboard-event-time">{formatClock(item.startTime)} – {formatClock(item.endTime)}</span>{priority && <Badge tone={priority.toLowerCase() as 'high' | 'medium' | 'low'}>{priority}</Badge>}</li>
            })}</ul> : <div className="dashboard-schedule-empty"><span className="schedule-empty-mark" aria-hidden="true"><CalendarGlyph size={18} /></span><div className="schedule-empty-copy"><strong>{hasPersonalData ? copy.dashboard.noActivitiesPlanned : copy.dashboard.noActivitiesYet}</strong><p>{hasPersonalData ? copy.dashboard.noActivitiesDetail : copy.dashboard.noActivitiesEmptyDetail}</p></div><button className="button button-small button-secondary" onClick={() => onNavigate('calendar')}><span>{copy.dashboard.addActivity}</span><ArrowUpRight size={14} /></button></div>}
            <button className="text-action schedule-link" onClick={() => onNavigate('calendar')}>{copy.dashboard.viewFullSchedule} <ArrowUpRight size={15} /></button>
          </div>
        </Card>
      </div>
      <div className="dashboard-right">
        <Card className="priority-card"><SectionTitle icon={<DashboardArtIcon kind="goal" size={34} className="target-art-icon" />} title={copy.dashboard.priorityTasks} action={<button className="text-action" onClick={() => onNavigate('tasks')}>{copy.dashboard.viewAll} <ArrowRight size={15} /></button>} />
          {!autoPriority && priorityTasks.length > 0 && <p className="muted-copy">{copy.dashboard.priorityPausedNote}</p>}
          {priorityTasks.length ? <div className="priority-task-list">{priorityTasks.map((task) => <TaskCard key={task.id} task={task} analysis={task.analysis} showPriorityBadge={autoPriority} onOpen={() => onOpenTask(task)} onToggle={() => onToggleTask(task)} />)}</div> : <div className="dashboard-compact-empty"><span className="empty-icon"><ArrowUpRight size={18} /></span><strong>{copy.dashboard.noPriorityTasks}</strong><p>{copy.dashboard.noPriorityTasksDetail}</p><button className="text-action" onClick={() => onNavigate('tasks')}>{copy.dashboard.addATask}</button></div>}
        </Card>
        <Card className="learning-progress-card"><SectionTitle icon={<DashboardArtIcon kind="learning" />} title={copy.dashboard.learningProgress} action={learning.status === 'active' ? <Badge tone="blue">{learning.progress}%</Badge> : learning.status === 'complete' ? <Badge tone="green">{copy.dashboard.completed}</Badge> : undefined} />
          {learning.status === 'active' ? <><div className="learning-current"><div><strong>{learning.module.title}</strong><span>{learning.module.description || 'Your learning path is underway.'}</span></div><div className="book-stack" aria-hidden="true"><img src="/images/learning-books.png" alt="" /></div></div><div className="progress-wrap"><progress value={learning.progress} max={100} aria-label={`${learning.module.title} progress`}>{learning.progress}%</progress><span>{learning.progress}%</span></div><button className="button button-secondary continue-button" onClick={() => onNavigate('learning')}>{copy.dashboard.continueLearning} <ArrowUpRight size={15} /></button></> : learning.status === 'complete' ? <div className="learning-empty learning-complete"><div><strong>{copy.dashboard.allModulesComplete}</strong><p>{isId ? `Kamu telah menyelesaikan ${learning.completedCount} modul.` : `You’ve completed ${learning.completedCount} ${learning.completedCount === 1 ? 'module' : 'modules'}.`}</p><button className="button button-secondary continue-button" onClick={() => onNavigate('learning')}>{copy.dashboard.reviewYourPath} <ArrowUpRight size={15} /></button></div><div className="book-stack" aria-hidden="true"><img src="/images/learning-books.png" alt="" /></div></div> : <div className="learning-empty"><div><strong>{copy.dashboard.startJourney}</strong><p>{copy.dashboard.startJourneyDetail}</p><button className="button button-secondary continue-button" onClick={() => onNavigate('learning')}>{copy.dashboard.startLearning} <ArrowUpRight size={15} /></button></div><div className="book-stack" aria-hidden="true"><img src="/images/learning-books.png" alt="" /></div></div>}
        </Card>
        <Card className="expense-summary-card"><SectionTitle icon={<DashboardArtIcon kind="expenses" />} title={selectedDate === todayISO() ? copy.dashboard.todaysExpenses : `${copy.dashboard.expensesLabel} · ${formatDate(selectedDate)}`} action={<button className="text-action" onClick={() => onNavigate('expenses')}>{selectedExpenses.length ? copy.dashboard.viewDetails : copy.dashboard.addExpense} <ArrowRight size={15} /></button>} />
          <div className="expense-summary"><div><strong>{money.format(total).replace('IDR', 'Rp').replace(/\s/g, '')}</strong><span>{copy.dashboard.transactionsCount(selectedExpenses.length)}</span></div>{selectedExpenses.length ? <ExpensePie expenses={selectedExpenses} /> : <div className="spending-bars-empty" aria-hidden="true" />}</div>
          {selectedExpenses.length > 0 && <ExpenseLegend expenses={selectedExpenses} />}
        </Card>
      </div>
    </div>
  </div>
}
