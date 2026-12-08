import { addDays, dateFromISO, formatDate, isoDate, todayISO } from './dates'
import { buildScheduleSuggestions, type BusyTime, type ScheduleSuggestion } from './planner'
import { analyzeTaskPriority, availableStudyMinutes, rankTasks } from './priority'
import type { CalendarEvent, LearningMaterial, LearningModule, PracticeAttempt, Task, UserSettings } from './types'

export interface LearningOverview {
  total: number
  completed: number
  inProgress: number
  remaining: number
  percent: number
  activeModule?: LearningModule
  completedModules: LearningModule[]
}

export interface PracticeSummary { total: number; answered: number; correct: number; percent: number }

const uniqueAttempts = (moduleId: string, attempts: PracticeAttempt[]) => {
  const seen = new Set<string>()
  return attempts.filter((attempt) => {
    if (attempt.moduleId !== moduleId || seen.has(attempt.questionId)) return false
    seen.add(attempt.questionId)
    return true
  })
}

export function moduleProgress(module: LearningModule, material: LearningMaterial | undefined, attempts: PracticeAttempt[]): number {
  if (module.status === 'Completed') return 100
  if (module.status === 'Not Started') return 0
  let progress = 10
  if (material) progress += 20
  const total = material?.practice.length ?? 0
  if (total) {
    const answered = uniqueAttempts(module.id, attempts).length
    progress += Math.round(50 * Math.min(1, answered / total))
    if (answered >= total) progress += 10
  }
  return Math.max(0, Math.min(95, progress))
}

export function practiceSummary(moduleId: string, material: LearningMaterial | undefined, attempts: PracticeAttempt[]): PracticeSummary {
  const total = material?.practice.length ?? 0
  if (!total) return { total: 0, answered: 0, correct: 0, percent: 0 }
  const answered = uniqueAttempts(moduleId, attempts)
  const correct = answered.filter((attempt) => attempt.correct).length
  return { total, answered: answered.length, correct, percent: Math.round((correct / total) * 100) }
}

export function learningOverview(modules: LearningModule[], materials: LearningMaterial[], attempts: PracticeAttempt[]): LearningOverview {
  if (!modules.length) return { total: 0, completed: 0, inProgress: 0, remaining: 0, percent: 0, completedModules: [] }
  const completedModules = modules.filter((module) => module.status === 'Completed')
  const inProgressModules = modules.filter((module) => module.status === 'In Progress')
  const percent = Math.round(modules.reduce((sum, module) => sum + moduleProgress(module, materials.find((material) => material.moduleId === module.id), attempts), 0) / modules.length)
  return {
    total: modules.length,
    completed: completedModules.length,
    inProgress: inProgressModules.length,
    remaining: modules.length - completedModules.length - inProgressModules.length,
    percent,
    activeModule: inProgressModules[0] ?? modules.find((module) => module.status === 'Not Started'),
    completedModules,
  }
}

export function nextRecommendedModule(modules: LearningModule[]): LearningModule | undefined {
  return modules.find((module) => module.status === 'In Progress')
    ?? modules.find((module) => module.status === 'Not Started')
    ?? modules[modules.length - 1]
}

export interface GeneratedModule { title: string; description: string; icon: string; estimatedMinutes: number }

export function modulesFromGenerated(generated: GeneratedModule[], existing: LearningModule[], now = new Date()): LearningModule[] {
  const stamp = now.getTime()
  const byTitle = new Map(existing.map((module) => [module.title.trim().toLowerCase(), module]))
  return generated.map((item, index) => {
    const previous = byTitle.get(item.title.trim().toLowerCase())
    return {
      id: previous?.id ?? `learning-module-${stamp}-${index + 1}`,
      title: item.title,
      description: item.description,
      icon: item.icon,
      status: previous?.status ?? 'Not Started',
      estimatedMinutes: item.estimatedMinutes,
      order: index,
      startedAt: previous?.startedAt,
      completedAt: previous?.completedAt,
    }
  })
}

export interface StudyPlanItem {
  id: string; source: 'task' | 'learning'; refId: string; title: string; date: string
  startTime: string; endTime: string; minutes: number; reason: string
}

export interface StudyPlanResult {
  items: StudyPlanItem[]
  unscheduledTaskIds: string[]
  skippedModuleIds: string[]
  nextDeadline?: { title: string; date: string }
  windowDays: number
}

export function buildLearningStudyPlan(input: {
  modules: LearningModule[]; tasks: Task[]; events: CalendarEvent[]; settings: UserSettings
  focus?: Array<{ moduleId: string; reason: string }>
  now?: Date; days?: number
}): StudyPlanResult {
  const now = input.now ?? new Date()
  const days = Math.max(1, Math.min(14, input.days ?? 7))
  const startDate = todayISO()
  const endDate = isoDate(addDays(dateFromISO(startDate), days))
  const dayStart = input.settings.studyStart > input.settings.studyEnd ? '09:00' : input.settings.studyStart
  const dayEnd = input.settings.studyStart > input.settings.studyEnd ? '18:00' : input.settings.studyEnd
  const busy: BusyTime[] = input.events
    .filter((event) => event.date >= startDate && event.date <= endDate)
    .map((event) => ({ date: event.date, startTime: event.startTime, endTime: event.endTime, title: event.title }))
  const ranked = rankTasks(input.tasks, now, availableStudyMinutes(dayStart, dayEnd))
  const taskSuggestions = buildScheduleSuggestions({
    tasks: ranked.map((task) => ({ id: task.id, title: task.title, deadline: task.deadline, estimatedMinutes: task.estimatedMinutes, priority: task.analysis.level })),
    events: busy, startDate, endDate, dayStart, dayEnd, breakMinutes: input.settings.breakMinutes,
  })
  const items: StudyPlanItem[] = taskSuggestions.suggestions.map((suggestion) => {
    const task = ranked.find((item) => item.id === suggestion.taskId)
    return {
      id: `plan-task-${suggestion.id}`,
      source: 'task' as const,
      refId: suggestion.taskId,
      title: suggestion.title,
      date: suggestion.date,
      startTime: suggestion.startTime,
      endTime: suggestion.endTime,
      minutes: suggestion.durationMinutes,
      reason: task ? `${task.analysis.level} priority · ${task.analysis.reason}` : 'Scheduled before its deadline.',
    }
  })

  const aiFocus = (input.focus ?? []).flatMap((entry) => {
    const module = input.modules.find((item) => item.id === entry.moduleId)
    return module && module.status !== 'Completed' ? [{ module, reason: entry.reason }] : []
  })
  const focusModules = aiFocus.length
    ? aiFocus
    : [...input.modules]
      .filter((module) => module.status !== 'Completed')
      .sort((a, b) => (a.status === b.status ? a.order - b.order : a.status === 'In Progress' ? -1 : 1))
      .slice(0, 3)
      .map((module) => ({ module, reason: '' }))
  const moduleTasks = focusModules.map(({ module }) => ({
    id: module.id,
    title: `Study: ${module.title}`,
    deadline: `${endDate}T23:59`,
    estimatedMinutes: Math.max(45, Math.min(120, Math.round(module.estimatedMinutes / 2))),
    priority: module.status === 'In Progress' ? 'Medium' as const : 'Low' as const,
  }))
  const learningBusy = [...busy, ...taskSuggestions.suggestions.map((suggestion): BusyTime => ({ date: suggestion.date, startTime: suggestion.startTime, endTime: suggestion.endTime, title: suggestion.title }))]
  const learningSuggestions = moduleTasks.length ? buildScheduleSuggestions({
    tasks: moduleTasks, events: learningBusy, startDate, endDate, dayStart, dayEnd, breakMinutes: input.settings.breakMinutes,
  }) : { suggestions: [] as ScheduleSuggestion[], unallocatedTaskIds: [] }
  learningSuggestions.suggestions.forEach((suggestion) => {
    const focus = focusModules.find((item) => item.module.id === suggestion.taskId)
    if (!focus) return
    items.push({
      id: `plan-learning-${suggestion.id}`,
      source: 'learning',
      refId: focus.module.id,
      title: suggestion.title,
      date: suggestion.date,
      startTime: suggestion.startTime,
      endTime: suggestion.endTime,
      minutes: suggestion.durationMinutes,
      reason: focus.reason || (focus.module.status === 'In Progress' ? `Keep momentum on ${focus.module.title}.` : `Recommended next topic in your path.`),
    })
  })
  items.sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
  const pendingDeadlines = ranked.filter((task) => task.status === 'pending').sort((a, b) => a.deadline.localeCompare(b.deadline))
  return {
    items: items.slice(0, 24),
    unscheduledTaskIds: taskSuggestions.unallocatedTaskIds,
    skippedModuleIds: moduleTasks.filter((task) => !learningSuggestions.suggestions.some((suggestion) => suggestion.taskId === task.id)).map((task) => task.id),
    nextDeadline: pendingDeadlines[0] ? { title: pendingDeadlines[0].title, date: pendingDeadlines[0].deadline } : undefined,
    windowDays: days,
  }
}

export function describeStudyPlanItem(item: StudyPlanItem): string {
  return `${formatDate(item.date, { weekday: 'short', month: 'short', day: 'numeric' })} · ${item.startTime}–${item.endTime}`
}

export function nextClassEvent(events: CalendarEvent[], now = new Date()): CalendarEvent | undefined {
  const currentDate = isoDate(now)
  const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  return events
    .filter((event) => event.type === 'Class' && (event.date > currentDate || (event.date === currentDate && event.endTime > currentTime)))
    .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`))[0]
}

export function taskUrgencyLabel(task: Task, now = new Date()): string {
  const analysis = analyzeTaskPriority(task, now)
  return `${analysis.level} priority`
}
