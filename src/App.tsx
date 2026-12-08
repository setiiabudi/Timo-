import { useEffect, useMemo, useState } from 'react'
import type { ChecklistItem, CalendarEvent, DailyExpenseSummary, Expense, LearningActivity, LearningChatMessage, LearningGoalProfile, LearningMaterial, LearningModule, PracticeAttempt, Task, UserSettings, WorkSession } from './domain/types'
import type { GeneratedModule, StudyPlanItem } from './domain/learning'
import { modulesFromGenerated } from './domain/learning'
import { addDays, dateFromISO, isoDate, setDisplayPreferences } from './domain/dates'
import { buildRealNotifications, getBrowserNotificationPermission } from './domain/notifications'
import { AuthGate, type ReadyWorkspace } from './auth/AuthGate'
import { useAuth } from './auth/AuthContext'
import { heartbeatDevice, revokeDevice } from './auth/device-sessions'
import { useAccountDevices } from './auth/useAccountDevices'
import { MultiDeviceConflictNotice } from './components/MultiDeviceConflictNotice'
import { SyncStatus } from './components/SyncStatus'
import { AppShell, type PageKey, type SearchResult } from './components/AppShell'
import { TaskForm } from './components/TaskForm'
import { TaskDetail } from './components/TaskDetail'
import { EventDetail } from './components/EventDetail'
import { EventForm, type SeriesScope } from './components/EventForm'
import { DashboardPage } from './pages/DashboardPage'
import { TasksPage } from './pages/TasksPage'
import { CalendarPage } from './pages/CalendarPage'
import { LearningPage } from './pages/LearningPage'
import { ExpensesPage } from './pages/ExpensesPage'
import { SettingsPage } from './pages/SettingsPage'

const pages: PageKey[] = ['home', 'calendar', 'tasks', 'learning', 'expenses', 'settings']
const currentPage = (): PageKey => {
  const key = window.location.hash.replace('#', '') as PageKey
  return pages.includes(key) ? key : 'home'
}
export default function App() {
  return <AuthGate>{(workspace) => <AuthenticatedPlanner workspace={workspace} />}</AuthGate>
}

function AuthenticatedPlanner({ workspace }: { workspace: ReadyWorkspace }) {
  const auth = useAuth()
  const accountDevices = useAccountDevices(auth.client, auth.session?.user.id ?? '', auth.sessionId ?? '')
  const { data, setData } = workspace
  const authEmail = auth.session?.user.email ?? ''
  setDisplayPreferences(data.settings)
  const [page, setPage] = useState<PageKey>(currentPage)
  const [search, setSearch] = useState('')
  const [toast, setToast] = useState('')
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  )
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [activeEvent, setActiveEvent] = useState<CalendarEvent | null>(null)
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null)
  const [searchTarget, setSearchTarget] = useState<{ kind: string; id: string } | null>(null)
  const activeTask = data.tasks.find((task) => task.id === activeTaskId)
  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 3400) }
  const isDark = data.settings.theme === 'dark' || (data.settings.theme === 'system' ? systemDark : data.settings.darkMode)

  useEffect(() => {
    document.getElementById('main')?.focus()
  }, [])

  useEffect(() => {
    setActiveTaskId(null)
    setEditingTask(null)
    setActiveEvent(null)
    setEditingEvent(null)
    setSearchTarget(null)
    setSearch('')
  }, [workspace.resetRevision])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches)
    setSystemDark(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    document.documentElement.lang = data.settings.language || 'en'
    const themeMeta = document.querySelector('meta[name="theme-color"]')
    if (themeMeta) themeMeta.setAttribute('content', isDark ? '#10182b' : '#f5f7ff')
  }, [data.settings.language, isDark])

  useEffect(() => {
    const onHashChange = () => setPage(currentPage())
    window.addEventListener('hashchange', onHashChange)
    if (!window.location.hash) window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#home`)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])
  useEffect(() => { document.title = `${page === 'home' ? 'Home' : page[0].toUpperCase() + page.slice(1)} · Timo` }, [page])

  const realNotifications = useMemo(() => buildRealNotifications(data), [data])

  useEffect(() => {
    if (!data.settings.notifications || !data.settings.notificationPrefs.browserNotifications) return
    if (getBrowserNotificationPermission() !== 'granted' || realNotifications.length === 0) return
    try {
      const seenRaw = window.sessionStorage.getItem('timo-notified-ids')
      const seen = new Set<string>(seenRaw ? JSON.parse(seenRaw) as string[] : [])
      const fresh = realNotifications.filter((item) => !seen.has(item.id))
      if (!fresh.length) return
      fresh.slice(0, 3).forEach((item) => {
        new Notification('Timo', { body: item.text })
        seen.add(item.id)
      })
      window.sessionStorage.setItem('timo-notified-ids', JSON.stringify([...seen].slice(-100)))
    } catch {
      // Ignore browser notification errors in restricted contexts.
    }
  }, [data.settings.notifications, data.settings.notificationPrefs.browserNotifications, realNotifications])

  const navigate = (target: PageKey) => { setSearchTarget(null); if (target !== page) window.location.hash = target }
  const saveTask = (task: Task) => setData((current) => ({ ...current, tasks: current.tasks.some((item) => item.id === task.id) ? current.tasks.map((item) => item.id === task.id ? task : item) : [task, ...current.tasks] }))
  const deleteTask = (id: string) => setData((current) => ({ ...current, tasks: current.tasks.filter((task) => task.id !== id), events: current.events.filter((event) => event.taskId !== id) }))
  const toggleTask = (task: Task) => setData((current) => ({ ...current, tasks: current.tasks.map((item) => item.id === task.id ? { ...item, status: item.status === 'completed' ? 'pending' as const : 'completed' as const, completedAt: item.status === 'completed' ? undefined : new Date().toISOString() } : item) }))
  const saveChecklist = (task: Task, checklist: ChecklistItem[]) => setData((current) => ({ ...current, tasks: current.tasks.map((item) => item.id === task.id ? { ...item, checklist } : item) }))
  const saveSessions = (task: Task, sessions: WorkSession[]) => setData((current) => {
    const ids = new Set([...task.sessions.map((item) => item.id), ...sessions.map((item) => item.id)])
    const linked = sessions.map((session): CalendarEvent => ({ id: session.id, title: session.title, date: session.date, startTime: session.startTime, endTime: session.endTime, type: 'Study', description: 'Task work session', reminder: '', taskId: task.id }))
    return { ...current, tasks: current.tasks.map((item) => item.id === task.id ? { ...item, sessions } : item), events: [...current.events.filter((event) => !ids.has(event.id)), ...linked] }
  })

  const saveEvent = (event: CalendarEvent, scope: SeriesScope = 'single') => setData((current) => {
    const existing = current.events.find((item) => item.id === event.id)
    const calendarFields = { title: event.title, startTime: event.startTime, endTime: event.endTime, type: event.type, description: event.description, location: event.location, reminder: event.reminder, recurring: event.recurring, manuallyEdited: true }
    let events: CalendarEvent[]
    if (!existing && event.recurring === 'weekly' && !event.seriesInstance) {
      events = [...current.events, ...Array.from({ length: 12 }, (_, week) => ({ ...event, id: week === 0 ? event.id : `${event.seriesId}-${week}`, date: isoDate(addDays(dateFromISO(event.date), week * 7)) }))]
    } else if (existing && existing.seriesId && scope !== 'single') {
      const delta = Math.round((dateFromISO(event.date).getTime() - dateFromISO(existing.date).getTime()) / 86_400_000)
      events = current.events.map((item) => {
        const belongs = item.seriesId === existing.seriesId && (scope === 'all' || item.date >= existing.date)
        return belongs ? { ...item, ...calendarFields, date: isoDate(addDays(dateFromISO(item.date), delta)) } : item
      })
    } else if (existing) events = current.events.map((item) => item.id === event.id ? { ...event, manuallyEdited: true } : item)
    else events = [...current.events, event]
    if (event.taskId) events = events.map((item) => item.id === event.id ? { ...item, taskId: event.taskId } : item)
    const linkedTask = event.taskId ? current.tasks.find((task) => task.id === event.taskId) : undefined
    const tasks = linkedTask ? current.tasks.map((task) => task.id === linkedTask.id ? { ...task, sessions: task.sessions.map((session) => session.id === event.id ? { ...session, date: event.date, startTime: event.startTime, endTime: event.endTime, title: event.title } : session) } : task) : current.tasks
    return { ...current, events, tasks }
  })
  const deleteEvent = (event: CalendarEvent, scope: SeriesScope = 'single') => setData((current) => {
    const remove = (item: CalendarEvent) => item.id === event.id || (event.seriesId && item.seriesId === event.seriesId && (scope === 'all' || (scope === 'following' && item.date >= event.date)))
    const removedIds = new Set(current.events.filter(remove).map((item) => item.id))
    return { ...current, events: current.events.filter((item) => !remove(item)), tasks: current.tasks.map((task) => ({ ...task, sessions: task.sessions.filter((session) => !removedIds.has(session.id)) })) }
  })
  const saveExpense = (expense: Expense) => setData((current) => ({ ...current, expenses: current.expenses.some((item) => item.id === expense.id) ? current.expenses.map((item) => item.id === expense.id ? expense : item) : [expense, ...current.expenses] }))
  const deleteExpense = (id: string) => setData((current) => ({ ...current, expenses: current.expenses.filter((expense) => expense.id !== id) }))
  const saveSummary = (summary: DailyExpenseSummary) => setData((current) => ({ ...current, dailySummaries: current.dailySummaries.some((item) => item.date === summary.date) ? current.dailySummaries.map((item) => item.date === summary.date ? summary : item) : [...current.dailySummaries, summary] }))
  const activityRecord = (kind: LearningActivity['kind'], label: string, moduleId?: string): LearningActivity => ({ id: `learning-activity-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, kind, moduleId: moduleId ?? '', label, createdAt: new Date().toISOString() })
  const saveGoalProfile = (goal: LearningGoalProfile) => setData((current) => ({ ...current, learningGoal: goal }))
  const applyLearningGoal = (goal: LearningGoalProfile, generated: GeneratedModule[], merge: boolean) => setData((current) => {
    const previous = merge ? current.learningPath : []
    const modules: LearningModule[] = modulesFromGenerated(generated, previous)
    const keepingProgress = merge && previous.length > 0
    const activities = merge ? current.learningActivity : []
    return {
      ...current,
      learningGoal: goal,
      learningPath: modules,
      learningMaterials: merge ? current.learningMaterials.filter((material) => modules.some((module) => module.id === material.moduleId)) : [],
      practiceAttempts: merge ? current.practiceAttempts.filter((attempt) => modules.some((module) => module.id === attempt.moduleId)) : [],
      learningChat: merge ? current.learningChat.filter((message) => !message.moduleId || modules.some((module) => module.id === message.moduleId)) : [],
      learningActivity: [...activities, activityRecord('started', keepingProgress ? `Updated learning path for ${goal.title}` : `Created learning path for ${goal.title}`)].slice(-500),
    }
  })
  const updateLearningModule = (module: LearningModule) => setData((current) => ({ ...current, learningPath: current.learningPath.map((item) => item.id === module.id ? module : item) }))
  const saveLearningMaterial = (material: LearningMaterial) => setData((current) => ({ ...current, learningMaterials: current.learningMaterials.some((item) => item.moduleId === material.moduleId) ? current.learningMaterials.map((item) => item.moduleId === material.moduleId ? material : item) : [...current.learningMaterials, material] }))
  const savePracticeAttempt = (attempt: PracticeAttempt) => setData((current) => ({ ...current, practiceAttempts: [...current.practiceAttempts.filter((item) => !(item.moduleId === attempt.moduleId && item.questionId === attempt.questionId)), attempt].slice(-500) }))
  const saveLearningActivity = (activity: LearningActivity) => setData((current) => ({ ...current, learningActivity: [...current.learningActivity, activity].slice(-500) }))
  const saveLearningChat = (message: LearningChatMessage) => setData((current) => ({ ...current, learningChat: [...current.learningChat, message].slice(-200) }))
  const addStudyPlanEvents = (items: StudyPlanItem[]) => setData((current) => {
    const createdIds = new Set<string>()
    const events: CalendarEvent[] = items.map((item) => {
      const base = `study-plan-${item.source}-${item.refId}-${item.date}-${item.startTime.replace(':', '')}`
      let id = base
      let suffix = 1
      while (current.events.some((event) => event.id === id) || createdIds.has(id)) id = `${base}-${suffix++}`
      createdIds.add(id)
      return {
        id, title: item.title, date: item.date, startTime: item.startTime, endTime: item.endTime,
        type: 'Study', description: `Smart Study Plan · ${item.reason}`, reminder: '',
        learningModuleId: item.source === 'learning' ? item.refId : undefined,
        taskId: item.source === 'task' ? item.refId : undefined,
      }
    })
    const taskSessions = events.flatMap((event, index) => event.taskId && items[index].source === 'task'
      ? [{ taskId: event.taskId, session: { id: event.id, date: event.date, startTime: event.startTime, endTime: event.endTime, title: event.title } }]
      : [])
    const tasks = taskSessions.length
      ? current.tasks.map((task) => {
        const additions = taskSessions.filter((entry) => entry.taskId === task.id).map((entry) => entry.session)
        return additions.length ? { ...task, sessions: [...task.sessions, ...additions] } : task
      })
      : current.tasks
    return {
      ...current,
      events: [...current.events, ...events],
      tasks,
      learningActivity: [...current.learningActivity, activityRecord('started', `Added ${events.length} study session${events.length === 1 ? '' : 's'} to the calendar`)].slice(-500),
    }
  })

  const results = useMemo<SearchResult[]>(() => {
    const query = search.trim().toLowerCase()
    if (!query) return []
    return [
      ...data.tasks.filter((item) => `${item.title} ${item.subject} ${item.description}`.toLowerCase().includes(query)).map((item) => ({ id: item.id, label: item.title, kind: 'Task', page: 'tasks' as const })),
      ...data.events.filter((item) => `${item.title} ${item.description}`.toLowerCase().includes(query)).map((item) => ({ id: item.id, label: item.title, kind: 'Schedule', page: 'calendar' as const })),
      ...data.learningPath.filter((item) => `${item.title} ${item.description}`.toLowerCase().includes(query)).map((item) => ({ id: item.id, label: item.title, kind: 'Learning', page: 'learning' as const })),
      ...data.expenses.filter((item) => `${item.purpose} ${item.category} ${item.notes}`.toLowerCase().includes(query)).map((item) => ({ id: item.id, label: item.purpose, kind: 'Expense', page: 'expenses' as const })),
    ]
  }, [data, search])
  const selectResult = (result: SearchResult) => {
    setSearchTarget({ kind: result.kind, id: result.id }); if (result.page !== page) window.location.hash = result.page; setSearch('')
    if (result.kind === 'Task') setActiveTaskId(result.id)
    if (result.kind === 'Schedule') setActiveEvent(data.events.find((event) => event.id === result.id) ?? null)
  }

  const saveSettings = async (nextSettings: UserSettings): Promise<{ ok: true } | { ok: false; error: string }> => {
    const normalized: UserSettings = {
      ...nextSettings,
      displayName: nextSettings.displayName.trim(),
      email: authEmail,
      bio: nextSettings.bio.trim(),
      studentInfo: {
        institution: nextSettings.studentInfo.institution.trim(),
        major: nextSettings.studentInfo.major.trim(),
        academicLevel: nextSettings.studentInfo.academicLevel.trim(),
      },
      learningGoal: nextSettings.learningGoal.trim(),
      darkMode: nextSettings.theme === 'dark',
    }
    try {
      await workspace.saveData((current) => ({ ...current, settings: normalized }))
      setDisplayPreferences(normalized)
      return { ok: true }
    } catch {
      return { ok: false, error: data.settings.language === 'id'
        ? 'Pengaturan belum tersinkron. Perubahan tetap disimpan sementara; periksa koneksi lalu coba lagi.'
        : 'Settings have not synced. Your changes are kept temporarily; check your connection and try again.' }
    }
  }

  const revokeSelectedDevice = async (sessionId: string) => {
    if (!auth.client || sessionId === auth.sessionId) throw new Error('Select another device.')
    await heartbeatDevice(auth.client)
    const revoked = await revokeDevice(auth.client, sessionId)
    if (!revoked) throw new Error('Device could not be revoked.')
    await accountDevices.refresh()
  }

  const clearLearningHistory = () => {
    setData((current) => ({
      ...current,
      learningActivity: [],
      learningChat: [],
      practiceAttempts: [],
    }))
  }

  return <div className={isDark ? 'theme-dark' : ''}>
    <AppShell
      page={page}
      name={data.settings.displayName}
      avatarDataUrl={data.settings.avatarDataUrl}
      language={data.settings.language}
      search={search}
      results={results}
      onSearch={setSearch}
      onSelectResult={selectResult}
      onNavigate={navigate}
      onOpenNotification={(item) => navigate(item.page)}
      notifications={realNotifications}
    >
      <SyncStatus language={data.settings.language} status={workspace.syncStatus} pendingCount={workspace.pendingCount} cacheError={workspace.cacheError} isClearing={workspace.isClearing} resetNotice={workspace.resetNotice} onRetry={workspace.retry} onDismissReset={workspace.dismissResetNotice} />
      <MultiDeviceConflictNotice notice={workspace.remoteNotice} language={data.settings.language} onKeep={workspace.dismissRemoteNotice} onDismiss={workspace.dismissRemoteNotice} onRevokeDevice={revokeSelectedDevice} />
      {page === 'home' && <DashboardPage key={workspace.resetRevision} data={data} onNavigate={navigate} onOpenTask={(task) => setActiveTaskId(task.id)} onOpenEvent={setActiveEvent} onToggleTask={toggleTask} />}
      {page === 'tasks' && <TasksPage key={workspace.resetRevision} data={data} onSaveTask={saveTask} onDeleteTask={deleteTask} onToggleTask={toggleTask} onChecklist={saveChecklist} onSessions={saveSessions} notify={notify} />}
      {page === 'calendar' && <CalendarPage key={workspace.resetRevision} data={data} onSaveEvent={saveEvent} onDeleteEvent={deleteEvent} onSaveTask={saveTask} onDeleteTask={deleteTask} onToggleTask={toggleTask} onChecklist={saveChecklist} onSessions={saveSessions} onNavigate={navigate} notify={notify} />}
      {page === 'learning' && <LearningPage key={workspace.resetRevision} data={data} initialModuleId={searchTarget?.kind === 'Learning' ? searchTarget.id : null} onApplyGoal={applyLearningGoal} onSaveGoal={saveGoalProfile} onUpdateModule={updateLearningModule} onSaveMaterial={saveLearningMaterial} onSaveAttempt={savePracticeAttempt} onSaveActivity={saveLearningActivity} onAddChatMessage={saveLearningChat} onAddPlanEvents={addStudyPlanEvents} onNavigate={navigate} notify={notify} />}
      {page === 'expenses' && <ExpensesPage key={workspace.resetRevision} data={data} initialExpenseId={searchTarget?.kind === 'Expense' ? searchTarget.id : null} onSaveExpense={saveExpense} onDeleteExpense={deleteExpense} onSaveSummary={saveSummary} notify={notify} />}
      {page === 'settings' && <SettingsPage key={workspace.resetRevision} data={data} settings={data.settings} authEmail={authEmail} devices={accountDevices.devices} currentSessionId={auth.sessionId ?? ''} devicesStatus={accountDevices.status} onRefreshDevices={accountDevices.refresh} onSave={saveSettings} onClearLearningHistory={clearLearningHistory} onSignOut={auth.signOut} onRevokeDevice={revokeSelectedDevice} onClearWorkspace={workspace.clearWorkspace} notify={notify} />}
    </AppShell>
    {activeTask && <TaskDetail task={activeTask} tasks={data.tasks} events={data.events} settings={data.settings} onClose={() => setActiveTaskId(null)} onEdit={() => { setEditingTask(activeTask); setActiveTaskId(null) }} onDelete={() => { deleteTask(activeTask.id); setActiveTaskId(null); notify('Task deleted.') }} onToggle={() => toggleTask(activeTask)} onChecklist={(items) => saveChecklist(activeTask, items)} onSessions={(sessions) => saveSessions(activeTask, sessions)} />}
    {editingTask && <TaskForm task={editingTask} onClose={() => setEditingTask(null)} onSave={(task) => { saveTask(task); setEditingTask(null); notify('Task saved.') }} />}
    {activeEvent && <EventDetail event={activeEvent} onClose={() => setActiveEvent(null)} onEdit={(event) => { setEditingEvent(event); setActiveEvent(null) }} onDelete={(event, scope) => { deleteEvent(event, scope); setActiveEvent(null); notify('Schedule removed.') }} />}
    {editingEvent && <EventForm event={editingEvent} date={editingEvent.date} data={data} onClose={() => setEditingEvent(null)} onSave={(event, scope) => { saveEvent(event, scope); setEditingEvent(null); notify('Schedule updated.') }} />}
    <div className="toast-region" aria-live="polite" aria-atomic="true">{toast && <div className="toast-message">{toast}</div>}</div>
  </div>
}
