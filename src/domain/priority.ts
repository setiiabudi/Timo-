import type { Difficulty, PriorityLevel, Task } from './types'

export interface PriorityInput {
  deadline: string
  estimatedMinutes: number
  difficulty: Difficulty
  importance: number
  status?: Task['status']
}

export interface PriorityContext {
  pendingWorkloadMinutes: number
  availableMinutesPerDay: number
  otherDeadlinesWithinThreeDays: number
}

export function availableStudyMinutes(startTime: string, endTime: string): number {
  const toMinutes = (value: string) => {
    const [hours, minutes] = value.split(':').map(Number)
    return hours * 60 + minutes
  }
  const available = toMinutes(endTime) - toMinutes(startTime)
  return available > 0 ? available : 180
}

export interface PriorityResult { level: PriorityLevel; score: number; reason: string }

export function analyzeTaskPriority(task: PriorityInput, now = new Date(), context?: PriorityContext): PriorityResult {
  const hours = (new Date(task.deadline).getTime() - now.getTime()) / 3_600_000
  const urgency = hours <= 0 ? 52 : hours <= 24 ? 42 : hours <= 72 ? 30 : hours <= 168 ? 18 : hours <= 336 ? 10 : 4
  const difficulty = task.difficulty === 'Hard' ? 12 : task.difficulty === 'Medium' ? 6 : 0
  const duration = task.estimatedMinutes >= 240 ? 8 : task.estimatedMinutes >= 90 ? 4 : 0
  const capacity = context ? Math.max(60, context.availableMinutesPerDay * 7) : 0
  const workloadRatio = capacity ? context!.pendingWorkloadMinutes / capacity : 0
  const workload = workloadRatio > 1.25 ? 14 : workloadRatio > .9 ? 9 : workloadRatio > .65 ? 5 : 0
  const deadlineCluster = context ? Math.min(9, context.otherDeadlinesWithinThreeDays * 3) : 0
  const score = urgency + difficulty + duration + Math.min(20, Math.round(task.importance * 0.7)) + workload + deadlineCluster
  const level: PriorityLevel = score >= 52 ? 'High' : score >= 26 ? 'Medium' : 'Low'
  const reason = hours <= 0
    ? 'This deadline has passed, so it should be addressed first.'
    : hours <= 72
      ? `Its deadline is ${hours < 24 ? 'today' : 'within the next few days'} and it needs focused work time.`
      : workloadRatio > .65 || deadlineCluster >= 6
        ? 'Your schedule has several deadlines and more work than your preferred study hours can comfortably hold.'
      : task.importance >= 15
        ? 'Its grade weight makes it important to plan ahead.'
        : 'There is time before the deadline, so a steady pace should keep you on track.'
  return { level, score, reason }
}

export function rankTasks(tasks: Task[], now = new Date(), availableMinutesPerDay = 240): Array<Task & { analysis: PriorityResult }> {
  const pending = tasks.filter((task) => task.status === 'pending')
  const pendingWorkloadMinutes = pending.filter((task) => {
    const hours = (new Date(task.deadline).getTime() - now.getTime()) / 3_600_000
    return hours >= -24 && hours <= 168
  }).reduce((total, task) => total + task.estimatedMinutes, 0)
  return pending.map((task) => {
    const otherDeadlinesWithinThreeDays = pending.filter((other) => other.id !== task.id && Math.abs(new Date(other.deadline).getTime() - new Date(task.deadline).getTime()) <= 72 * 3_600_000).length
    const context = { pendingWorkloadMinutes, availableMinutesPerDay, otherDeadlinesWithinThreeDays }
    return { ...task, analysis: analyzeTaskPriority(task, now, context) }
  })
    .sort((a, b) => b.analysis.score - a.analysis.score || a.deadline.localeCompare(b.deadline))
}

export function estimateTaskDuration(title: string, description: string, difficulty: Difficulty): number {
  const text = `${title} ${description}`.toLowerCase()
  let minutes = difficulty === 'Hard' ? 180 : difficulty === 'Medium' ? 120 : 60
  if (/project|build|implement|prototype|programming/.test(text)) minutes += 120
  if (/essay|report|paper|presentation|assignment/.test(text)) minutes += 60
  if (/study|exam|midterm|final/.test(text)) minutes += 90
  if (/read|review|summar|reflection/.test(text)) minutes += 30
  return Math.min(480, Math.ceil(minutes / 15) * 15)
}

export function formatLateness(deadline: string, completedAt: string): string | undefined {
  const minutesLate = Math.floor((new Date(completedAt).getTime() - new Date(deadline).getTime()) / 60_000)
  if (minutesLate < 1) return undefined
  if (minutesLate < 60) return `Completed ${minutesLate} ${minutesLate === 1 ? 'minute' : 'minutes'} late`
  if (minutesLate < 1_440) {
    const hours = Math.floor(minutesLate / 60)
    return `Completed ${hours} ${hours === 1 ? 'hour' : 'hours'} late`
  }
  const days = Math.floor(minutesLate / 1_440)
  return `Completed ${days} ${days === 1 ? 'day' : 'days'} late`
}
