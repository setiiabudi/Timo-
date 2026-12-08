import type { GeneratedModule } from '../domain/learning'
import type { AiExplanationLevel, AiResponseStyle, LearningApproach, LearningChatMessage, LearningMaterial, PracticeQuestion } from '../domain/types'

export interface AiPromptPreferences {
  responseStyle: AiResponseStyle
  explanationLevel: AiExplanationLevel
}

export class LearningApiError extends Error {
  status: number
  constructor(message: string, status = 0) {
    super(message)
    this.name = 'LearningApiError'
    this.status = status
  }
}

export interface LearningGoalPayload { title: string; purpose: string; approach: LearningApproach }

async function postJson<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new LearningApiError('Could not reach the AI service. Check your connection and try again.')
  }
  let data: unknown = null
  try { data = await response.json() } catch { /* A non-JSON error still gets a useful fallback below. */ }
  if (!response.ok) {
    const message = data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
      ? data.error
      : 'The AI service could not complete this request. Please try again.'
    throw new LearningApiError(message, response.status)
  }
  return data as T
}

function normalizeModule(module: GeneratedModule): GeneratedModule {
  return {
    title: module.title.trim(),
    description: module.description.trim(),
    icon: module.icon,
    estimatedMinutes: Number.isFinite(module.estimatedMinutes) ? module.estimatedMinutes : 60,
  }
}

export async function generateLearningPath(goal: LearningGoalPayload, signal?: AbortSignal, preferences?: AiPromptPreferences): Promise<GeneratedModule[]> {
  const data = await postJson<{ modules?: GeneratedModule[] }>('/api/learning/roadmap', { goal, preferences }, signal)
  if (!Array.isArray(data.modules) || data.modules.length < 3) throw new LearningApiError('The AI returned an incomplete learning path. Please try again.')
  return data.modules.map(normalizeModule)
}

export interface GeneratedMaterialResponse {
  explanation: string[]; keyPoints: string[]; examples: LearningMaterial['examples']
  practice: PracticeQuestion[]; resources: LearningMaterial['resources']
}

export async function generateLearningMaterial(input: {
  goal: LearningGoalPayload
  module: { title: string; description: string; index: number; total: number }
  preferences?: AiPromptPreferences
}, signal?: AbortSignal): Promise<GeneratedMaterialResponse> {
  const data = await postJson<{ material?: GeneratedMaterialResponse }>('/api/learning/material', input, signal)
  const material = data.material
  if (!material || !Array.isArray(material.explanation) || material.explanation.length < 2 || !Array.isArray(material.practice) || material.practice.length < 2) {
    throw new LearningApiError('The AI returned incomplete study material. Please try again.')
  }
  return {
    ...material,
    practice: material.practice.map((question, index) => ({ ...question, id: question.id || `q${index + 1}` })),
  }
}

export async function askLearningAssistant(input: {
  goal: LearningGoalPayload
  module: { title: string; description: string; keyPoints: string[] } | null
  messages: Array<Pick<LearningChatMessage, 'role' | 'content'>>
  prompt: string
  preferences?: AiPromptPreferences
}, signal?: AbortSignal): Promise<string> {
  const data = await postJson<{ reply?: string }>('/api/learning/chat', input, signal)
  if (!data.reply?.trim()) throw new LearningApiError('The AI assistant returned an empty answer. Please try again.')
  return data.reply.trim()
}

export interface StudyPlanAiResult {
  strategy: string
  focus: Array<{ moduleId: string; reason: string }>
}

export async function generateStudyPlan(input: {
  goal: LearningGoalPayload
  modules: Array<{ id: string; title: string; description: string; status: string; progress: number; estimatedMinutes: number }>
  tasks: Array<{ title: string; deadline: string; priority: string; estimatedMinutes: number }>
  events: Array<{ title: string; date: string; startTime: string; endTime: string; type: string }>
  windowDays: number
  studyWindow: { start: string; end: string }
  preferences?: AiPromptPreferences
}, signal?: AbortSignal): Promise<StudyPlanAiResult> {
  const data = await postJson<Partial<StudyPlanAiResult>>('/api/learning/plan', input, signal)
  if (typeof data.strategy !== 'string' || !data.strategy.trim() || !Array.isArray(data.focus) || !data.focus.length) {
    throw new LearningApiError('The AI returned an incomplete study plan. Please try again.')
  }
  return {
    strategy: data.strategy.trim(),
    focus: data.focus.filter((item) => item && typeof item.moduleId === 'string' && typeof item.reason === 'string'),
  }
}
