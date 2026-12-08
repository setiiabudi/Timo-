import { useMemo, useState } from 'react'
import { Plus, Search, Sparkles } from 'lucide-react'
import type { ChecklistItem, Task, TimoData, WorkSession } from '../domain/types'
import { availableStudyMinutes, rankTasks } from '../domain/priority'
import { formatDate } from '../domain/dates'
import { getAppCopy } from '../domain/i18n'
import { TaskCard } from '../components/TaskCard'
import { TaskForm } from '../components/TaskForm'
import { TaskDetail } from '../components/TaskDetail'
import { DashboardArtIcon } from '../components/DashboardArtIcon'
import { Badge, Card, EmptyState, PageHeading, Progress, SectionTitle } from '../components/UI'

type Filter = 'All Tasks' | 'Pending' | 'Completed'
type Sort = 'AI Priority' | 'Deadline' | 'Recently Added' | 'Difficulty'

export function TasksPage({ data, onSaveTask, onDeleteTask, onToggleTask, onChecklist, onSessions, notify }: {
  data: TimoData; onSaveTask: (task: Task) => void; onDeleteTask: (id: string) => void
  onToggleTask: (task: Task) => void; onChecklist: (task: Task, items: ChecklistItem[]) => void
  onSessions: (task: Task, sessions: WorkSession[]) => void; notify: (message: string) => void
}) {
  const copy = getAppCopy(data.settings.language)
  const autoAnalysis = data.settings.aiPrefs.autoTaskPriorityAnalysis
  const [filter, setFilter] = useState<Filter>('All Tasks')
  const [sort, setSort] = useState<Sort>(autoAnalysis ? 'AI Priority' : 'Deadline')
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Task | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [analysisTick, setAnalysisTick] = useState(0)
  const [manualAnalyzed, setManualAnalyzed] = useState(false)
  const priorityActive = autoAnalysis || manualAnalyzed
  const ranked = useMemo(
    () => priorityActive ? rankTasks(data.tasks, new Date(), availableStudyMinutes(data.settings.studyStart, data.settings.studyEnd)) : [],
    [priorityActive, data.tasks, data.settings.studyStart, data.settings.studyEnd, analysisTick],
  )
  const highThisWeek = ranked.filter((task) => { const hours = new Date(task.deadline).getTime() - Date.now(); return task.analysis.level === 'High' && hours >= 0 && hours < 7 * 86_400_000 }).length
  const completed = data.tasks.filter((task) => task.status === 'completed').length
  const selectedTask = data.tasks.find((task) => task.id === selectedId)
  const visibleTasks = useMemo(() => {
    let items = data.tasks.filter((task) => filter === 'All Tasks' || (filter === 'Pending' ? task.status === 'pending' : task.status === 'completed'))
    if (query.trim()) items = items.filter((task) => `${task.title} ${task.subject} ${task.description}`.toLowerCase().includes(query.toLowerCase()))
    return [...items].sort((a, b) => {
      if (sort === 'AI Priority' && priorityActive) {
        if (a.status !== b.status) return a.status === 'pending' ? -1 : 1
        return (ranked.find((item) => item.id === b.id)?.analysis.score ?? -1) - (ranked.find((item) => item.id === a.id)?.analysis.score ?? -1) || b.createdAt.localeCompare(a.createdAt)
      }
      if (sort === 'Recently Added') return b.createdAt.localeCompare(a.createdAt)
      if (sort === 'Difficulty') return ['Hard', 'Medium', 'Easy'].indexOf(a.difficulty) - ['Hard', 'Medium', 'Easy'].indexOf(b.difficulty)
      return a.deadline.localeCompare(b.deadline)
    })
  }, [data.tasks, filter, query, ranked, sort, priorityActive])

  const saveTask = (task: Task) => {
    const isUpdate = data.tasks.some((item) => item.id === task.id)
    onSaveTask(task)
    setAdding(false)
    setEditing(null)
    setSelectedId(task.id)
    if (autoAnalysis) {
      notify(isUpdate ? 'Task updated.' : `Task added. Quick estimate: ${task.estimatedMinutes} minutes. Priority suggestions refreshed.`)
    } else {
      notify(isUpdate ? 'Task updated. Automatic priority analysis is off.' : 'Task added. Automatic priority analysis is off.')
    }
  }
  const openEdit = (task: Task) => { setSelectedId(null); setEditing(task) }
  const toggle = (task: Task) => { onToggleTask(task); notify(task.status === 'completed' ? 'Task moved back to pending.' : 'Task completed. Nice work!') }
  const filterLabels: Record<Filter, string> = { 'All Tasks': copy.tasks.allTasks, Pending: copy.tasks.pending, Completed: copy.tasks.completed }

  return <div className="tasks-page">
    <PageHeading title={copy.tasks.title} subtitle={copy.tasks.subtitle} action={<button className="button button-primary" onClick={() => setAdding(true)}><Plus size={18} />{copy.tasks.addTask}</button>} />
    <div className="task-toolbar"><div className="task-filters" role="group" aria-label="Filter tasks by status">{(['All Tasks', 'Pending', 'Completed'] as const).map((item) => <button key={item} className={`filter-button ${filter === item ? 'active' : ''}`} aria-pressed={filter === item} onClick={() => setFilter(item)}>{filterLabels[item]}<span>{item === 'All Tasks' ? data.tasks.length : data.tasks.filter((task) => task.status === (item === 'Pending' ? 'pending' : 'completed')).length}</span></button>)}</div>
      <div className="task-controls"><label className="inline-search"><Search size={16} /><input aria-label="Search tasks" placeholder={copy.tasks.searchPlaceholder} value={query} onChange={(event) => setQuery(event.target.value)} /></label><label className="sort-label"><span>{copy.tasks.sortBy}</span><select aria-label="Sort tasks" value={sort} onChange={(event) => setSort(event.target.value as Sort)}>{(['AI Priority', 'Deadline', 'Recently Added', 'Difficulty'] as const).map((option) => <option key={option} value={option}>{copy.tasks.sortOptions[option]}</option>)}</select></label></div>
    </div>
    <div className="task-page-grid"><div className="task-list-column">
      {visibleTasks.length ? <div className="task-list">{visibleTasks.map((task) => <TaskCard key={task.id} task={task} analysis={ranked.find((item) => item.id === task.id)?.analysis} showPriorityBadge={priorityActive} onOpen={() => setSelectedId(task.id)} onToggle={() => toggle(task)} />)}</div> : data.tasks.length === 0 ? <Card><EmptyState title={copy.tasks.noTasksYet} detail={copy.tasks.noTasksDetail} action={<button className="button button-primary" onClick={() => setAdding(true)}><Plus size={17} />{copy.tasks.addFirstTask}</button>} /></Card> : <Card><EmptyState title={query ? `No tasks match “${query}”` : filter === 'Completed' ? copy.tasks.nothingCompleted : copy.tasks.allCaughtUp} detail={query ? 'Try a different search or clear your filters.' : filter === 'Completed' ? copy.tasks.completedShowHere : copy.tasks.noPendingTasks} action={query ? <button className="text-action" onClick={() => { setQuery(''); setFilter('All Tasks') }}>{copy.tasks.clearFilters}</button> : undefined} /></Card>}
    </div><aside className="task-aside">
       <Card className="task-analysis-card"><SectionTitle icon={<DashboardArtIcon kind="insight" size={28} />} title={copy.tasks.priorityAnalysisTitle} /><div className="analysis-count">{priorityActive ? highThisWeek : '—'}<span>{priorityActive ? copy.tasks.dueThisWeek(highThisWeek) : copy.tasks.autoAnalysisOffNote}</span></div><p>{copy.tasks.priorityAnalysisBody}</p><button className="button button-secondary button-full" onClick={() => { setManualAnalyzed(true); setAnalysisTick((value) => value + 1); notify('Priority analysis refreshed using your latest task details.') }}><Sparkles size={16} />{copy.tasks.reanalyzeButton}</button><small className="analysis-source">{autoAnalysis ? 'Rule-based priority engine · Auto-analysis ON' : 'Rule-based priority engine · Manual mode'}</small></Card>
       <Card className="task-stats-card"><SectionTitle icon={<DashboardArtIcon kind="goal" size={28} />} title={copy.tasks.quickStats} /><div className="stat-pair"><div><span>{copy.tasks.totalTasks}</span><strong>{data.tasks.length}</strong></div><div><span>{copy.tasks.completedCountLabel}</span><strong>{completed}</strong></div></div><Progress value={data.tasks.length ? Math.round(completed / data.tasks.length * 100) : 0} label={copy.tasks.overallCompletion} />
      </Card>
       <Card className="upcoming-card"><SectionTitle icon={<DashboardArtIcon kind="goal" size={28} />} title={copy.tasks.comingUp} action={<span className="subtle-copy">{copy.tasks.next7Days}</span>} />{ranked.filter((task) => new Date(task.deadline).getTime() - Date.now() < 7 * 86_400_000).slice(0, 3).map((task) => <button className="upcoming-row" key={task.id} onClick={() => setSelectedId(task.id)}><span><strong>{task.title}</strong><small>{formatDate(task.deadline)}</small></span><Badge tone={task.analysis.level.toLowerCase() as 'high' | 'medium' | 'low'}>{task.analysis.level}</Badge></button>)}{ranked.length === 0 && <p className="muted-copy">{copy.tasks.upcomingEmpty}</p>}</Card>
    </aside></div>
    {adding && <TaskForm onClose={() => setAdding(false)} onSave={saveTask} />}
    {editing && <TaskForm task={editing} onClose={() => setEditing(null)} onSave={saveTask} />}
    {selectedTask && <TaskDetail task={selectedTask} tasks={data.tasks} events={data.events} settings={data.settings} onClose={() => setSelectedId(null)} onEdit={() => openEdit(selectedTask)} onDelete={() => { onDeleteTask(selectedTask.id); setSelectedId(null); notify('Task deleted.') }} onToggle={() => toggle(selectedTask)} onChecklist={(items) => onChecklist(selectedTask, items)} onSessions={(sessions) => onSessions(selectedTask, sessions)} />}
  </div>
}
