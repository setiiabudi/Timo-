import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Clock3, ListChecks, Plus, Wallet } from 'lucide-react'
import { CalendarGlyph } from '../components/CalendarGlyph'
import type { CalendarEvent, ChecklistItem, Task, TimoData, WorkSession } from '../domain/types'
import { addDays, dateFromISO, formatClock, formatDate, formatLongDate, isoDate, monthLabel, startOfWeek, todayISO, weekdayShortLabels } from '../domain/dates'
import { getAppCopy } from '../domain/i18n'
import { analyzeTaskPriority } from '../domain/priority'
import { createScheduledClassEvents, isLegacyImportedClass, type ExtractedClass } from '../domain/schedule-import'
import { MonthGrid } from '../components/MonthGrid'
import { DayView, WeekView } from '../components/CalendarViews'
import { EventDetail } from '../components/EventDetail'
import { EventForm, type SeriesScope } from '../components/EventForm'
import { TaskForm } from '../components/TaskForm'
import { TaskDetail } from '../components/TaskDetail'
import { Badge, Card, EmptyState, PageHeading, SectionTitle } from '../components/UI'

type View = 'Month' | 'Week' | 'Day'
const money = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })

export function CalendarPage({ data, onSaveEvent, onDeleteEvent, onSaveTask, onDeleteTask, onToggleTask, onChecklist, onSessions, onNavigate, notify }: {
  data: TimoData; onSaveEvent: (event: CalendarEvent, scope: SeriesScope) => void; onDeleteEvent: (event: CalendarEvent, scope: SeriesScope) => void
  onSaveTask: (task: Task) => void; onDeleteTask: (id: string) => void; onToggleTask: (task: Task) => void
  onChecklist: (task: Task, items: ChecklistItem[]) => void; onSessions: (task: Task, sessions: WorkSession[]) => void
  onNavigate: (page: 'expenses') => void; notify: (message: string) => void
}) {
  const copy = getAppCopy(data.settings.language)
  const [view, setView] = useState<View>(data.settings.calendarPrefs.defaultView)
  useEffect(() => { setView(data.settings.calendarPrefs.defaultView) }, [data.settings.calendarPrefs.defaultView])
  const [selectedDate, setSelectedDate] = useState(() => todayISO())
  const [month, setMonth] = useState(() => { const today = new Date(); return new Date(today.getFullYear(), today.getMonth(), 1) })
  const [eventForm, setEventForm] = useState<{ event?: CalendarEvent; date: string; time?: string; type?: 'Activity' | 'Class' } | null>(null)
  const [openEvent, setOpenEvent] = useState<CalendarEvent | null>(null)
  const [addingTask, setAddingTask] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)
  const selectedTask = data.tasks.find((task) => task.id === selectedTaskId)
  const dayEvents = data.events.filter((event) => event.date === selectedDate).sort((a, b) => a.startTime.localeCompare(b.startTime))
  const showDeadlines = data.settings.calendarPrefs.showTaskDeadlines
  const deadlines = showDeadlines ? data.tasks.filter((task) => task.status === 'pending' && task.deadline.slice(0, 10) === selectedDate).sort((a, b) => a.deadline.localeCompare(b.deadline)) : []
  const selectedTasks = showDeadlines ? data.tasks.filter((task) => task.deadline.slice(0, 10) === selectedDate).sort((a, b) => a.status === b.status ? a.deadline.localeCompare(b.deadline) : a.status === 'pending' ? -1 : 1) : []
  const expenses = data.expenses.filter((expense) => expense.date === selectedDate).sort((a, b) => a.time.localeCompare(b.time))
  const totalExpenses = expenses.reduce((sum, expense) => sum + expense.amount, 0)
  const activeDates = new Set([
    ...data.events.map((event) => event.date),
    ...(showDeadlines ? data.tasks.filter((task) => task.status === 'pending').map((task) => task.deadline.slice(0, 10)) : []),
    ...data.expenses.map((expense) => expense.date),
  ])
  const setDate = (value: string) => { setSelectedDate(value); const date = dateFromISO(value); setMonth(new Date(date.getFullYear(), date.getMonth(), 1)) }
  const movePeriod = (amount: number) => {
    if (view === 'Month') setMonth(new Date(month.getFullYear(), month.getMonth() + amount, 1))
    else setDate(isoDate(addDays(dateFromISO(selectedDate), amount * (view === 'Week' ? 7 : 1))))
  }
  const startEvent = (date = selectedDate, time?: string, type: 'Activity' | 'Class' = 'Activity') => setEventForm({ date, time, type })
  const saveEvent = (event: CalendarEvent, scope: SeriesScope) => { onSaveEvent(event, scope); setEventForm(null); notify(eventForm?.event ? 'Schedule updated.' : 'Added to your calendar.') }
  const removeEvent = (event: CalendarEvent, scope: SeriesScope) => { onDeleteEvent(event, scope); setOpenEvent(null); notify('Schedule removed from your calendar.') }
  const saveTask = (task: Task) => { onSaveTask(task); setAddingTask(false); setEditingTask(null); notify('Task saved and ready to plan.') }
  const addExtractedClasses = (classes: ExtractedClass[], replaceLegacyImports: boolean) => {
    const legacy = replaceLegacyImports ? data.events.filter(isLegacyImportedClass) : []
    const { events, conflicts } = createScheduledClassEvents(classes, data.events.filter((event) => !replaceLegacyImports || !isLegacyImportedClass(event)))
    const removedSeries = new Set<string>()
    legacy.forEach((event) => {
      if (event.seriesId && !removedSeries.has(event.seriesId)) {
        onDeleteEvent(event, 'all')
        removedSeries.add(event.seriesId)
      }
    })
    events.forEach((event) => onSaveEvent(event, 'single'))
    if (events.length) setDate(events[0].date)
    const conflictCount = new Set(conflicts.map((item) => item.eventId)).size
    notify(events.length ? `${events.length} dated class sessions added${legacy.length ? `; ${legacy.length} older weekly sessions removed` : ''}${conflictCount ? `; review ${conflictCount} schedule conflict${conflictCount === 1 ? '' : 's'}` : ''}.` : 'These class sessions are already on your calendar.')
  }
  const weekStart = startOfWeek(dateFromISO(selectedDate), data.settings.weekStartsOn)
  const weekdayLabels = weekdayShortLabels(data.settings.weekStartsOn, data.settings.language)

  return <div className="calendar-page">
    <PageHeading title={copy.calendar.title} subtitle={copy.calendar.subtitle} />
    <div className="calendar-actions"><button className="button button-primary" onClick={() => startEvent(selectedDate)}><Plus size={16} />{copy.calendar.addSchedule}</button></div>
    <div className="calendar-toolbar"><div className="view-switcher" role="group" aria-label="Calendar view">{(['Month', 'Week', 'Day'] as const).map((item) => <button key={item} className={view === item ? 'active' : ''} aria-pressed={view === item} onClick={() => setView(item)}>{copy.calendar.views[item]}</button>)}</div><div className="date-navigation"><button className="icon-button" aria-label={`Previous ${view.toLowerCase()}`} onClick={() => movePeriod(-1)}><ArrowLeft size={18} /></button><strong>{view === 'Month' ? monthLabel(month) : view === 'Week' ? `${formatDate(isoDate(weekStart))} – ${formatDate(isoDate(addDays(weekStart, 6)))}` : formatLongDate(selectedDate)}</strong><button className="icon-button" aria-label={`Next ${view.toLowerCase()}`} onClick={() => movePeriod(1)}><ArrowRight size={18} /></button></div></div>
    {view === 'Month' ? <div className="calendar-page-grid"><Card className="calendar-month-card"><MonthGrid month={month} selectedDate={selectedDate} activityDates={activeDates} weekStartsOn={data.settings.weekStartsOn} weekdayLabels={weekdayLabels} onMonthChange={setMonth} onSelectDate={setDate} onAddDate={(date) => startEvent(date)} /></Card><div className="calendar-side-column"><DateDetails copy={copy} date={selectedDate} events={dayEvents} deadlines={deadlines} expenses={expenses} totalExpenses={totalExpenses} onEvent={setOpenEvent} onExpenses={() => onNavigate('expenses')} onAdd={() => startEvent(selectedDate)} /><SelectedDateTasks copy={copy} date={selectedDate} tasks={selectedTasks} showPriority={data.settings.aiPrefs.autoTaskPriorityAnalysis} onTask={setSelectedTaskId} onToggle={onToggleTask} /></div></div> : <><Card className="calendar-expanded-view">{view === 'Week' ? <WeekView date={dateFromISO(selectedDate)} events={data.events} weekStartsOn={data.settings.weekStartsOn} onSelectDate={setDate} onOpenEvent={setOpenEvent} onAdd={startEvent} /> : <DayView date={selectedDate} events={data.events} onOpenEvent={setOpenEvent} onAdd={startEvent} />}</Card><div className="calendar-side-column calendar-side-wide"><DateDetails copy={copy} date={selectedDate} events={dayEvents} deadlines={deadlines} expenses={expenses} totalExpenses={totalExpenses} onEvent={setOpenEvent} onExpenses={() => onNavigate('expenses')} onAdd={() => startEvent(selectedDate)} /><SelectedDateTasks copy={copy} date={selectedDate} tasks={selectedTasks} showPriority={data.settings.aiPrefs.autoTaskPriorityAnalysis} onTask={setSelectedTaskId} onToggle={onToggleTask} /></div></>}
    {eventForm && <EventForm event={eventForm.event} date={eventForm.date} startTime={eventForm.time} initialType={eventForm.type} data={data} onImportClasses={addExtractedClasses} onClose={() => setEventForm(null)} onSave={saveEvent} />}
    {openEvent && <EventDetail event={openEvent} onClose={() => setOpenEvent(null)} onEdit={(event) => { setOpenEvent(null); setEventForm({ event, date: event.date, time: event.startTime }) }} onDelete={removeEvent} />}
    {addingTask && <TaskForm onClose={() => setAddingTask(false)} onSave={saveTask} />}
    {selectedTask && <TaskDetail task={selectedTask} tasks={data.tasks} events={data.events} settings={data.settings} onClose={() => setSelectedTaskId(null)} onEdit={() => { setEditingTask(selectedTask); setSelectedTaskId(null) }} onDelete={() => { onDeleteTask(selectedTask.id); setSelectedTaskId(null); notify('Task deleted.') }} onToggle={() => onToggleTask(selectedTask)} onChecklist={(items) => onChecklist(selectedTask, items)} onSessions={(sessions) => onSessions(selectedTask, sessions)} />}
    {editingTask && <TaskForm task={editingTask} onClose={() => setEditingTask(null)} onSave={saveTask} />}
  </div>
}

function DateDetails({ copy, date, events, deadlines, expenses, totalExpenses, onEvent, onExpenses, onAdd }: {
  copy: ReturnType<typeof getAppCopy>; date: string; events: CalendarEvent[]; deadlines: Task[]; expenses: TimoData['expenses']; totalExpenses: number
  onEvent: (event: CalendarEvent) => void; onExpenses: () => void; onAdd: () => void
}) {
  return <Card className="date-details-card"><div className="selected-date-heading"><div><span className="eyebrow">{copy.calendar.selectedDay}</span><h2>{formatLongDate(date)}</h2></div>{date === todayISO() && <Badge tone="blue">{copy.calendar.today}</Badge>}</div>
    <div className="date-summary-grid"><div><CalendarGlyph size={17} /><strong>{deadlines.length}</strong><span>{copy.calendar.deadlines}</span></div><div><Wallet size={17} /><strong className="summary-money">{money.format(totalExpenses).replace('IDR', 'Rp').replace(/\s/g, '')}</strong><span>{copy.calendar.expenses}</span></div><div><Clock3 size={17} /><strong>{events.length}</strong><span>{copy.calendar.activities}</span></div></div>
    <section className="date-detail-section"><SectionTitle title={copy.calendar.expenses} action={<button className="text-action" onClick={onExpenses}>{copy.calendar.viewDetails} <ArrowRight size={14} /></button>} />
      {expenses.length ? <ul className="expense-date-list">{expenses.slice(0, 3).map((item) => <li key={item.id}><span><i className="expense-dot" />{item.purpose}</span><strong>{money.format(item.amount)}</strong></li>)}</ul> : <p className="muted-copy">{copy.calendar.noExpenses}</p>}
    </section>
    <section className="date-detail-section"><SectionTitle title={copy.calendar.schedule} action={<button className="text-action" onClick={onAdd}><Plus size={15} />{copy.calendar.add}</button>} />
      {events.length ? <ul className="timeline-list calendar-timeline">{events.map((event) => <li key={event.id}><span className={`timeline-dot event-${event.type.toLowerCase()}`} /><span className="timeline-time">{formatClock(event.startTime)}</span><button className="timeline-event" onClick={() => onEvent(event)}><strong>{event.title}</strong><small>{formatClock(event.startTime)}–{formatClock(event.endTime)} · {event.type}{event.recurring && ` · ${copy.calendar.weekly}`}</small></button></li>)}</ul> : <EmptyState title={copy.calendar.emptyTitle} detail={copy.calendar.emptyDetail} action={<button className="button button-secondary" onClick={onAdd}><Plus size={16} />{copy.calendar.addSchedule}</button>} />}
    </section>
  </Card>
}

function SelectedDateTasks({ copy, date, tasks, showPriority, onTask, onToggle }: {
  copy: ReturnType<typeof getAppCopy>; date: string; tasks: Task[]; showPriority: boolean; onTask: (id: string) => void; onToggle: (task: Task) => void
}) {
  const pendingCount = tasks.filter((task) => task.status === 'pending').length
  return <Card className="calendar-tasks-card">
    <SectionTitle icon={<ListChecks size={19} />} title={copy.calendar.tasks} action={<Badge tone={pendingCount ? 'blue' : 'muted'}>{tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}</Badge>} />
    {tasks.length ? <ul className="calendar-task-list">{tasks.map((task) => {
      const priority = showPriority ? analyzeTaskPriority(task).level : undefined
      return <li key={task.id} className={task.status === 'completed' ? 'completed' : ''}>
        <label className="task-check-label"><input type="checkbox" checked={task.status === 'completed'} onChange={() => onToggle(task)} aria-label={`${task.status === 'completed' ? 'Reopen' : 'Complete'} ${task.title}`} /></label>
        <button className="calendar-task-main" onClick={() => onTask(task.id)}><strong>{task.title}</strong><small>{task.subject || copy.calendar.personalTask} · {copy.calendar.dueAt} {formatClock(task.deadline.slice(11, 16))}</small></button>
        {task.status === 'pending' && priority && <Badge tone={priority.toLowerCase() as 'high' | 'medium' | 'low'}>{priority}</Badge>}
      </li>
    })}</ul> : <p className="muted-copy">{copy.calendar.noTasksOnDate(date === todayISO())}</p>}
  </Card>
}
