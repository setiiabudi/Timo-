import { useEffect, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { createEmptyData } from './seed'
import type {
  AiPreferences,
  CalendarPreferences,
  LearningActivity,
  LearningActivityKind,
  LearningChatMessage,
  LearningGoalProfile,
  LearningMaterial,
  LearningModule,
  LearningResourceType,
  LearningStatus,
  NotificationPreferences,
  PracticeAttempt,
  StudentProfileInfo,
  TimoData,
  UserSettings,
} from '../domain/types'

export const STORAGE_KEY = 'timo-data-v1'
export const STORAGE_VERSION = 3

const demoIds = {
  tasks: new Set(['task-programming', 'task-database', 'task-ai-project', 'task-midterm', 'task-reading', 'task-overdue', 'task-completed']),
  events: new Set(['event-class', 'event-assignment', 'event-lunch', 'event-learning', 'event-badminton', 'event-class-tomorrow']),
  topics: new Set(['topic-python']),
  roadmap: new Set(['road-variables', 'road-conditions', 'road-loops', 'road-functions', 'road-project']),
  expenses: new Set(['expense-lunch', 'expense-transport', 'expense-coffee', 'expense-yesterday']),
}

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value && typeof value === 'object')
const text = (value: unknown, max = 4_000) => typeof value === 'string' ? value.trim().slice(0, max) : ''
const timestamp = (value: unknown) => typeof value === 'string' && !Number.isNaN(new Date(value).getTime()) ? value : new Date().toISOString()
const statusValue = (value: unknown): LearningStatus => value === 'Completed' || value === 'In Progress' || value === 'Not Started' ? value : 'Not Started'

function hasKnownDemoRecords(parsed: Record<string, unknown>): boolean {
  return Object.entries(demoIds).some(([key, ids]) => Array.isArray(parsed[key]) && parsed[key].some((item) => isRecord(item) && typeof item.id === 'string' && ids.has(item.id)))
}

function normalizeGoal(value: unknown, legacyGoal: string): LearningGoalProfile | null {
  if (isRecord(value)) {
    const title = text(value.title, 120)
    if (title) return {
      title,
      purpose: text(value.purpose, 1_200),
      approach: value.approach === 'Guided' ? 'Guided' : 'Flexible',
      createdAt: timestamp(value.createdAt),
      updatedAt: timestamp(value.updatedAt),
    }
  }
  if (legacyGoal.trim()) {
    const now = new Date().toISOString()
    return { title: legacyGoal.trim().slice(0, 120), purpose: '', approach: 'Flexible', createdAt: now, updatedAt: now }
  }
  return null
}

function normalizeModule(value: unknown, order: number): LearningModule | null {
  if (!isRecord(value)) return null
  const title = text(value.title, 160)
  if (!title) return null
  return {
    id: text(value.id, 100) || `learning-module-${order + 1}`,
    title,
    description: text(value.description, 400),
    icon: text(value.icon, 40) || 'book',
    status: statusValue(value.status),
    estimatedMinutes: typeof value.estimatedMinutes === 'number' && Number.isFinite(value.estimatedMinutes) ? Math.max(15, Math.min(600, Math.round(value.estimatedMinutes))) : 60,
    order: typeof value.order === 'number' && Number.isFinite(value.order) ? value.order : order,
    startedAt: typeof value.startedAt === 'string' ? value.startedAt : undefined,
    completedAt: typeof value.completedAt === 'string' ? value.completedAt : undefined,
  }
}

function normalizePath(value: unknown): LearningModule[] | null {
  if (!Array.isArray(value)) return null
  const modules = value.map((item, index) => normalizeModule(item, index)).filter((item): item is LearningModule => Boolean(item))
  return modules.length ? modules.sort((a, b) => a.order - b.order).map((item, index) => ({ ...item, order: index })) : null
}

function legacyPath(topics: TimoData['topics'], roadmap: TimoData['roadmap']): LearningModule[] {
  const modules: LearningModule[] = []
  const seen = new Set<string>()
  const add = (title: string, status: LearningStatus, estimatedMinutes: number) => {
    const key = title.trim().toLowerCase()
    if (!key || seen.has(key)) return
    seen.add(key)
    const index = modules.length
    modules.push({
      id: `learning-module-${index + 1}`,
      title: title.trim(),
      description: '',
      icon: 'book',
      status,
      estimatedMinutes,
      order: index,
      startedAt: status === 'In Progress' ? new Date().toISOString() : undefined,
      completedAt: status === 'Completed' ? new Date().toISOString() : undefined,
    })
  }
  topics.forEach((topic) => add(typeof topic.title === 'string' ? topic.title : '', topic.completed ? 'Completed' : topic.progress > 0 ? 'In Progress' : 'Not Started', 60))
  roadmap.forEach((step) => add(typeof step.title === 'string' ? step.title : '', statusValue(step.status), 45))
  return modules
}

function normalizeMaterials(value: unknown): LearningMaterial[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!isRecord(item)) return []
    const moduleId = text(item.moduleId, 100)
    if (!moduleId) return []
    return [{
      moduleId,
      explanation: Array.isArray(item.explanation) ? item.explanation.filter((entry): entry is string => typeof entry === 'string').slice(0, 12) : [],
      keyPoints: Array.isArray(item.keyPoints) ? item.keyPoints.filter((entry): entry is string => typeof entry === 'string').slice(0, 20) : [],
      examples: Array.isArray(item.examples) ? item.examples.filter(isRecord).flatMap((entry) => {
        const title = text(entry.title, 160)
        const body = text(entry.body, 2_000)
        return title && body ? [{ title, body }] : []
      }).slice(0, 8) : [],
      practice: Array.isArray(item.practice) ? item.practice.filter(isRecord).flatMap((entry) => {
        const question = text(entry.question, 800)
        const options = Array.isArray(entry.options) ? entry.options.filter((option): option is string => typeof option === 'string').slice(0, 6) : []
        const correctIndex = typeof entry.correctIndex === 'number' ? entry.correctIndex : -1
        if (!question || options.length < 2 || correctIndex < 0 || correctIndex >= options.length) return []
        return [{ id: text(entry.id, 100) || `q-${question.slice(0, 24)}`, question, options, correctIndex, explanation: text(entry.explanation, 2_000) }]
      }).slice(0, 10) : [],
      resources: Array.isArray(item.resources) ? item.resources.filter(isRecord).flatMap((entry) => {
        const title = text(entry.title, 200)
        const query = text(entry.query, 200)
        if (!title || !query) return []
        const type: LearningResourceType = entry.type === 'Article' || entry.type === 'Documentation' || entry.type === 'Video' || entry.type === 'Other' ? entry.type : 'Other'
        return [{ title, type, reason: text(entry.reason, 400), query }]
      }).slice(0, 8) : [],
      generatedAt: timestamp(item.generatedAt),
    }]
  })
}

function normalizeAttempts(value: unknown): PracticeAttempt[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!isRecord(item)) return []
    const moduleId = text(item.moduleId, 100)
    const questionId = text(item.questionId, 120)
    if (!moduleId || !questionId || typeof item.answerIndex !== 'number') return []
    return [{ id: text(item.id, 120) || `attempt-${questionId}-${Date.now()}`, moduleId, questionId, answerIndex: item.answerIndex, correct: item.correct === true, answeredAt: timestamp(item.answeredAt) }]
  }).slice(-500)
}

function normalizeActivity(value: unknown): LearningActivity[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!isRecord(item)) return []
    const moduleId = text(item.moduleId, 100)
    const label = text(item.label, 300)
    if (!moduleId || !label) return []
    const kind: LearningActivityKind = item.kind === 'started' || item.kind === 'material-generated' || item.kind === 'practice-answered' || item.kind === 'completed' ? item.kind : 'started'
    return [{ id: text(item.id, 120) || `activity-${Date.now()}`, kind, moduleId, label, createdAt: timestamp(item.createdAt) }]
  }).slice(-500)
}

function normalizeChat(value: unknown): LearningChatMessage[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!isRecord(item)) return []
    const content = text(item.content, 12_000)
    if (!content) return []
    return [{ id: text(item.id, 120) || `chat-${Date.now()}`, role: item.role === 'assistant' ? 'assistant' as const : 'user' as const, content, createdAt: timestamp(item.createdAt), moduleId: text(item.moduleId, 100) || undefined }]
  }).slice(-200)
}

function normalizeStudentInfo(value: unknown, defaults: StudentProfileInfo): StudentProfileInfo {
  if (!isRecord(value)) return { ...defaults }
  return {
    institution: text(value.institution, 160),
    major: text(value.major, 160),
    academicLevel: text(value.academicLevel, 80),
  }
}

function normalizeNotificationPrefs(value: unknown, defaults: NotificationPreferences): NotificationPreferences {
  if (!isRecord(value)) return { ...defaults }
  const bool = (key: keyof NotificationPreferences, fallback: boolean) =>
    typeof value[key] === 'boolean' ? value[key] as boolean : fallback
  const lead = typeof value.reminderLeadMinutes === 'number' && Number.isFinite(value.reminderLeadMinutes)
    ? Math.max(5, Math.min(10_080, Math.round(value.reminderLeadMinutes)))
    : defaults.reminderLeadMinutes
  return {
    taskReminders: bool('taskReminders', defaults.taskReminders),
    upcomingDeadlineReminders: bool('upcomingDeadlineReminders', defaults.upcomingDeadlineReminders),
    overdueTaskNotifications: bool('overdueTaskNotifications', defaults.overdueTaskNotifications),
    classScheduleReminders: bool('classScheduleReminders', defaults.classScheduleReminders),
    upcomingActivityReminders: bool('upcomingActivityReminders', defaults.upcomingActivityReminders),
    learningScheduleReminders: bool('learningScheduleReminders', defaults.learningScheduleReminders),
    learningProgressReminders: bool('learningProgressReminders', defaults.learningProgressReminders),
    dailyExpenseSummary: bool('dailyExpenseSummary', defaults.dailyExpenseSummary),
    browserNotifications: bool('browserNotifications', defaults.browserNotifications),
    generalUpdates: bool('generalUpdates', defaults.generalUpdates),
    reminderLeadMinutes: lead,
  }
}

function normalizeAiPrefs(value: unknown, defaults: AiPreferences): AiPreferences {
  if (!isRecord(value)) return { ...defaults }
  const responseStyle = value.responseStyle === 'concise' || value.responseStyle === 'balanced' || value.responseStyle === 'detailed'
    ? value.responseStyle : defaults.responseStyle
  const explanationLevel = value.explanationLevel === 'beginner' || value.explanationLevel === 'intermediate' || value.explanationLevel === 'advanced'
    ? value.explanationLevel : defaults.explanationLevel
  const bool = (key: keyof AiPreferences, fallback: boolean) =>
    typeof value[key] === 'boolean' ? value[key] as boolean : fallback
  return {
    responseStyle,
    explanationLevel,
    autoTaskPriorityAnalysis: bool('autoTaskPriorityAnalysis', defaults.autoTaskPriorityAnalysis),
    learningRecommendations: bool('learningRecommendations', defaults.learningRecommendations),
    autoPrepareMaterials: bool('autoPrepareMaterials', defaults.autoPrepareMaterials),
    assistantSuggestions: bool('assistantSuggestions', defaults.assistantSuggestions),
    allowScheduleContext: bool('allowScheduleContext', defaults.allowScheduleContext),
  }
}

function normalizeCalendarPrefs(value: unknown, defaults: CalendarPreferences): CalendarPreferences {
  if (!isRecord(value)) return { ...defaults }
  const defaultView = value.defaultView === 'Month' || value.defaultView === 'Week' || value.defaultView === 'Day'
    ? value.defaultView : defaults.defaultView
  const allowedReminders = new Set(['', 'At start time', '15 minutes before', '30 minutes before', '1 hour before'])
  const defaultReminder = typeof value.defaultReminder === 'string' && allowedReminders.has(value.defaultReminder)
    ? value.defaultReminder : defaults.defaultReminder
  const duration = typeof value.defaultEventDurationMinutes === 'number' && Number.isFinite(value.defaultEventDurationMinutes)
    ? Math.max(15, Math.min(480, Math.round(value.defaultEventDurationMinutes)))
    : defaults.defaultEventDurationMinutes
  const timezone = typeof value.timezone === 'string' && value.timezone.trim() ? value.timezone.trim().slice(0, 80) : defaults.timezone
  return {
    defaultView,
    defaultReminder,
    defaultEventDurationMinutes: duration,
    showTaskDeadlines: typeof value.showTaskDeadlines === 'boolean' ? value.showTaskDeadlines : defaults.showTaskDeadlines,
    timezone,
  }
}

function normalizeSettings(raw: Record<string, unknown>, defaults: UserSettings, isKnownDemoState: boolean): UserSettings {
  const displayName = isKnownDemoState && raw.displayName === 'Budi Santoso' ? '' : text(raw.displayName, 120)
  const learningGoal = isKnownDemoState && raw.learningGoal === 'Build useful Python projects' ? '' : text(raw.learningGoal, 160)
  const avatarDataUrl = typeof raw.avatarDataUrl === 'string' && raw.avatarDataUrl.startsWith('data:image/')
    ? raw.avatarDataUrl.slice(0, 400_000)
    : ''
  const theme = raw.theme === 'light' || raw.theme === 'dark' || raw.theme === 'system'
    ? raw.theme
    : raw.darkMode === true ? 'dark' : 'light'
  const darkMode = theme === 'dark' || (theme === 'light' ? false : raw.darkMode === true)
  const language = raw.language === 'id' ? 'id' : 'en'
  const dateFormat = raw.dateFormat === 'dmy' || raw.dateFormat === 'mdy' || raw.dateFormat === 'ymd' || raw.dateFormat === 'locale'
    ? raw.dateFormat : defaults.dateFormat
  const timeFormat = raw.timeFormat === '24h' ? '24h' : '12h'
  const weekStartsOn = raw.weekStartsOn === 0 || raw.weekStartsOn === 1 ? raw.weekStartsOn : defaults.weekStartsOn
  const studyStart = typeof raw.studyStart === 'string' && /^\d{2}:\d{2}$/.test(raw.studyStart) ? raw.studyStart : defaults.studyStart
  const studyEnd = typeof raw.studyEnd === 'string' && /^\d{2}:\d{2}$/.test(raw.studyEnd) ? raw.studyEnd : defaults.studyEnd
  const breakMinutes = typeof raw.breakMinutes === 'number' && Number.isFinite(raw.breakMinutes)
    ? Math.max(5, Math.min(60, Math.round(raw.breakMinutes)))
    : defaults.breakMinutes
  return {
    displayName,
    email: text(raw.email, 160),
    avatarDataUrl,
    bio: text(raw.bio, 400),
    studentInfo: normalizeStudentInfo(raw.studentInfo, defaults.studentInfo),
    studyStart,
    studyEnd,
    breakMinutes,
    notifications: typeof raw.notifications === 'boolean' ? raw.notifications : defaults.notifications,
    notificationPrefs: normalizeNotificationPrefs(raw.notificationPrefs, defaults.notificationPrefs),
    darkMode,
    theme,
    language,
    dateFormat,
    timeFormat,
    weekStartsOn,
    learningGoal,
    aiPrefs: normalizeAiPrefs(raw.aiPrefs, defaults.aiPrefs),
    calendarPrefs: normalizeCalendarPrefs(raw.calendarPrefs, defaults.calendarPrefs),
  }
}

function migrateLegacyData(parsed: Record<string, unknown>): TimoData {
  const empty = createEmptyData()
  const settings = isRecord(parsed.settings) ? parsed.settings : {}
  const isKnownDemoState = settings.displayName === 'Budi Santoso' || hasKnownDemoRecords(parsed)
  const demoExpenseDates = new Set(isKnownDemoState && Array.isArray(parsed.expenses)
    ? parsed.expenses.filter((item) => isRecord(item) && typeof item.id === 'string' && demoIds.expenses.has(item.id)).map((item) => isRecord(item) ? item.date : undefined)
    : [])
  const withoutDemo = <T extends { id?: string }>(value: unknown, ids: Set<string>): T[] =>
    Array.isArray(value) ? value.filter((item) => !isKnownDemoState || !isRecord(item) || typeof item.id !== 'string' || !ids.has(item.id)) as T[] : []
  const migratedSettings = normalizeSettings(settings, empty.settings, isKnownDemoState)
  const topics = withoutDemo<TimoData['topics'][number]>(parsed.topics, demoIds.topics)
  const roadmap = withoutDemo<TimoData['roadmap'][number]>(parsed.roadmap, demoIds.roadmap)
  const learningPath = normalizePath(parsed.learningPath) ?? legacyPath(topics, roadmap)
  const normalizedGoal = normalizeGoal(parsed.learningGoal, typeof migratedSettings.learningGoal === 'string' ? migratedSettings.learningGoal : '')
  const learningGoal = normalizedGoal ?? (learningPath.length ? {
    title: (topics[0]?.title || learningPath[0].title).slice(0, 120),
    purpose: topics[0]?.purpose ?? '',
    approach: 'Flexible' as const,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  } : null)
  return {
    ...empty,
    ...parsed,
    schemaVersion: STORAGE_VERSION,
    settings: migratedSettings as TimoData['settings'],
    tasks: Array.isArray(parsed.tasks) ? withoutDemo<TimoData['tasks'][number]>(parsed.tasks, demoIds.tasks) : [],
    events: Array.isArray(parsed.events) ? withoutDemo<TimoData['events'][number]>(parsed.events, demoIds.events) : [],
    topics,
    roadmap,
    learningGoal,
    learningPath,
    learningMaterials: normalizeMaterials(parsed.learningMaterials),
    practiceAttempts: normalizeAttempts(parsed.practiceAttempts),
    learningActivity: normalizeActivity(parsed.learningActivity),
    learningChat: normalizeChat(parsed.learningChat),
    expenses: withoutDemo<TimoData['expenses'][number]>(parsed.expenses, demoIds.expenses),
    dailySummaries: Array.isArray(parsed.dailySummaries)
      ? parsed.dailySummaries.filter((item) => !isRecord(item) || !demoExpenseDates.has(item.date)) as TimoData['dailySummaries']
      : [],
  }
}

export function loadData(): TimoData {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved) {
      const parsed: unknown = JSON.parse(saved)
      if (isRecord(parsed) && Array.isArray(parsed.tasks) && Array.isArray(parsed.events)) {
        const normalized = migrateLegacyData(parsed)
        if (parsed.schemaVersion !== STORAGE_VERSION || settingsContainKnownDemo(parsed)) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized))
        return normalized
      }
    }
  } catch {
    // A fresh in-memory session is still usable if local browser storage is unavailable.
  }
  return createEmptyData()
}

function settingsContainKnownDemo(parsed: Record<string, unknown>): boolean {
  const settings = isRecord(parsed.settings) ? parsed.settings : {}
  return settings.displayName === 'Budi Santoso' || hasKnownDemoRecords(parsed)
}

export function persistData(data: TimoData): { ok: true } | { ok: false; error: string } {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    return { ok: true }
  } catch {
    return { ok: false, error: 'Your changes could not be saved because browser storage is full or unavailable.' }
  }
}

export function estimateStorageBytes(data: TimoData): number {
  try {
    return new Blob([JSON.stringify(data)]).size
  } catch {
    return JSON.stringify(data).length
  }
}

export function useTimoData(): [TimoData, Dispatch<SetStateAction<TimoData>>, string | null] {
  const [data, setData] = useState<TimoData>(loadData)
  const [storageError, setStorageError] = useState<string | null>(null)
  useEffect(() => {
    const result = persistData(data)
    setStorageError(result.ok ? null : 'Your changes are visible for this session, but browser storage is full or unavailable.')
  }, [data])
  return [data, setData, storageError]
}
