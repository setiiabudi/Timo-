export type LearningApproach = 'Flexible' | 'Guided'

export interface LearningGoalInput { title: string; purpose: string; approach: LearningApproach }
export interface GeneratedModule { title: string; description: string; icon: string; estimatedMinutes: number }
export interface GeneratedMaterial {
  explanation: string[]
  keyPoints: string[]
  examples: Array<{ title: string; body: string }>
  practice: Array<{ id: string; question: string; options: string[]; correctIndex: number; explanation: string }>
  resources: Array<{ title: string; type: 'Article' | 'Documentation' | 'Video' | 'Other'; reason: string; query: string }>
}

export class LearningApiError extends Error {
  constructor(statusCode: number, message: string)
  statusCode: number
}

export function normalizeLearningGoal(value: unknown): LearningGoalInput
export function normalizeModuleContext(value: unknown): { title: string; description: string; index: number; total: number }
export function normalizeRoadmap(value: unknown): GeneratedModule[]
export function normalizeMaterial(value: unknown): GeneratedMaterial
export function normalizeChatInput(value: unknown): {
  prompt: string; goal: LearningGoalInput
  module: { title: string; description: string; keyPoints: string[] } | null
  messages: Array<{ role: 'user' | 'assistant'; content: string }>
}
export function normalizeStudyPlanInput(value: unknown): {
  goal: LearningGoalInput
  modules: Array<{ id: string; title: string; description: string; status: 'Not Started' | 'In Progress' | 'Completed'; progress: number; estimatedMinutes: number }>
  tasks: Array<{ title: string; deadline: string; priority: 'High' | 'Medium' | 'Low'; estimatedMinutes: number }>
  events: Array<{ title: string; date: string; startTime: string; endTime: string; type: string }>
  windowDays: number
  studyWindow: { start: string; end: string }
}
export function normalizeStudyPlanReply(value: unknown, input: ReturnType<typeof normalizeStudyPlanInput>): {
  strategy: string; focus: Array<{ moduleId: string; reason: string }>
}
export function extractChatReply(response: unknown): string
export function generateLearningRoadmap(input: unknown, environment?: NodeJS.ProcessEnv): Promise<{ modules: GeneratedModule[] }>
export function generateLearningMaterial(input: unknown, environment?: NodeJS.ProcessEnv): Promise<{ material: GeneratedMaterial }>
export function askLearningAssistant(input: unknown, environment?: NodeJS.ProcessEnv): Promise<{ reply: string }>
export function generateStudyPlan(input: unknown, environment?: NodeJS.ProcessEnv): Promise<{ strategy: string; focus: Array<{ moduleId: string; reason: string }> }>
