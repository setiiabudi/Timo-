export type TaskStatus = 'pending' | 'completed'
export type PriorityLevel = 'High' | 'Medium' | 'Low'
export type Difficulty = 'Easy' | 'Medium' | 'Hard'
export type EventType = 'Study' | 'Class' | 'Exam' | 'Assignment' | 'Meeting' | 'Activity' | 'Sport' | 'Work' | 'Personal' | 'Others' | 'Task' | 'Learning'

export interface ChecklistItem { id: string; title: string; completed: boolean }
export interface WorkSession { id: string; date: string; startTime: string; endTime: string; title: string }
export interface Attachment { name: string; mimeType: string; dataUrl: string }

export interface Task {
  id: string; title: string; subject: string; description: string; deadline: string
  estimatedMinutes: number; difficulty: Difficulty; importance: number; createdAt: string
  status: TaskStatus; completedAt?: string; attachment?: Attachment; checklist: ChecklistItem[]
  sessions: WorkSession[]
}

export interface CalendarEvent {
  id: string; title: string; date: string; startTime: string; endTime: string
  type: EventType; description: string; reminder: string; location?: string; seriesId?: string
  recurring?: 'weekly'; taskId?: string; learningModuleId?: string; manuallyEdited?: boolean; seriesInstance?: boolean
}

export type LearningApproach = 'Flexible' | 'Guided'
export type LearningStatus = 'Not Started' | 'In Progress' | 'Completed'
export type LearningResourceType = 'Article' | 'Documentation' | 'Video' | 'Other'
export type LearningActivityKind = 'started' | 'material-generated' | 'practice-answered' | 'completed'

export interface LearningGoalProfile {
  title: string; purpose: string; approach: LearningApproach; createdAt: string; updatedAt: string
}

export interface LearningModule {
  id: string; title: string; description: string; icon: string; status: LearningStatus
  estimatedMinutes: number; order: number; startedAt?: string; completedAt?: string
}

export interface LearningExample { title: string; body: string }

export interface PracticeQuestion {
  id: string; question: string; options: string[]; correctIndex: number; explanation: string
}

export interface LearningResource {
  title: string; type: LearningResourceType; reason: string; query: string
}

export interface LearningMaterial {
  moduleId: string; explanation: string[]; keyPoints: string[]; examples: LearningExample[]
  practice: PracticeQuestion[]; resources: LearningResource[]; generatedAt: string
}

export interface PracticeAttempt {
  id: string; moduleId: string; questionId: string; answerIndex: number; correct: boolean; answeredAt: string
}

export interface LearningActivity {
  id: string; kind: LearningActivityKind; moduleId: string; label: string; createdAt: string
}

export interface LearningChatMessage {
  id: string; role: 'user' | 'assistant'; content: string; createdAt: string; moduleId?: string
}

// Legacy learning records are kept so existing user data can be migrated safely.
export interface LearningTopic { id: string; title: string; purpose: string; completed: boolean; progress: number }
export interface RoadmapStep { id: string; title: string; status: 'Not Started' | 'In Progress' | 'Completed' }
export interface Expense { id: string; amount: number; purpose: string; category: string; date: string; time: string; notes: string }
export interface DailyExpenseSummary { date: string; generatedAt: string; total: number; transactionCount: number; categoryTotals: Record<string, number>; text: string; source: 'rule-based' }
export type ThemePreference = 'light' | 'dark' | 'system'
export type LanguagePreference = 'en' | 'id'
export type DateFormatPreference = 'locale' | 'dmy' | 'mdy' | 'ymd'
export type TimeFormatPreference = '12h' | '24h'
export type CalendarViewPreference = 'Month' | 'Week' | 'Day'
export type AiResponseStyle = 'concise' | 'balanced' | 'detailed'
export type AiExplanationLevel = 'beginner' | 'intermediate' | 'advanced'

export interface StudentProfileInfo {
  institution: string
  major: string
  academicLevel: string
}

export interface NotificationPreferences {
  taskReminders: boolean
  upcomingDeadlineReminders: boolean
  overdueTaskNotifications: boolean
  classScheduleReminders: boolean
  upcomingActivityReminders: boolean
  learningScheduleReminders: boolean
  learningProgressReminders: boolean
  dailyExpenseSummary: boolean
  browserNotifications: boolean
  generalUpdates: boolean
  reminderLeadMinutes: number
}

export interface AiPreferences {
  responseStyle: AiResponseStyle
  explanationLevel: AiExplanationLevel
  autoTaskPriorityAnalysis: boolean
  learningRecommendations: boolean
  autoPrepareMaterials: boolean
  assistantSuggestions: boolean
  allowScheduleContext: boolean
}

export interface CalendarPreferences {
  defaultView: CalendarViewPreference
  defaultReminder: string
  defaultEventDurationMinutes: number
  showTaskDeadlines: boolean
  timezone: string
}

export interface UserSettings {
  displayName: string
  email: string
  avatarDataUrl: string
  bio: string
  studentInfo: StudentProfileInfo
  studyStart: string
  studyEnd: string
  breakMinutes: number
  notifications: boolean
  notificationPrefs: NotificationPreferences
  darkMode: boolean
  theme: ThemePreference
  language: LanguagePreference
  dateFormat: DateFormatPreference
  timeFormat: TimeFormatPreference
  weekStartsOn: 0 | 1
  learningGoal: string
  aiPrefs: AiPreferences
  calendarPrefs: CalendarPreferences
}
export interface TimoData {
  tasks: Task[]; events: CalendarEvent[]; topics: LearningTopic[]; roadmap: RoadmapStep[]
  learningGoal: LearningGoalProfile | null; learningPath: LearningModule[]
  learningMaterials: LearningMaterial[]; practiceAttempts: PracticeAttempt[]
  learningActivity: LearningActivity[]; learningChat: LearningChatMessage[]
  expenses: Expense[]; dailySummaries: DailyExpenseSummary[]; settings: UserSettings; schemaVersion: number
}
