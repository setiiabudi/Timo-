import type { PriorityLevel } from './types'

export interface PlanTask { id: string; title: string; deadline: string; estimatedMinutes: number; priority: PriorityLevel }
export interface BusyTime { date: string; startTime: string; endTime: string; title: string }
export interface ScheduleSuggestion {
  id: string; taskId: string; title: string; date: string; startTime: string; endTime: string; durationMinutes: number
}
export interface SchedulePlanInput {
  tasks: PlanTask[]; events: BusyTime[]; startDate: string; endDate: string
  dayStart: string; dayEnd: string; breakMinutes: number
}

const toMinutes = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}
const toTime = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
const toDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const priorityOrder: Record<PriorityLevel, number> = { High: 0, Medium: 1, Low: 2 }

export function buildScheduleSuggestions(input: SchedulePlanInput): { suggestions: ScheduleSuggestion[]; unallocatedTaskIds: string[] } {
  const suggestions: ScheduleSuggestion[] = []
  const unallocatedTaskIds: string[] = []
  const first = new Date(`${input.startDate}T12:00:00`)
  const last = new Date(`${input.endDate}T12:00:00`)
  const tasks = [...input.tasks].sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority] || a.deadline.localeCompare(b.deadline))
  const startMinute = toMinutes(input.dayStart)
  const endMinute = toMinutes(input.dayEnd)

  for (const task of tasks) {
    let remaining = Math.max(0, task.estimatedMinutes)
    const dueDate = task.deadline.slice(0, 10)
    for (let day = new Date(first); day <= last && remaining > 0; day.setDate(day.getDate() + 1)) {
      const date = toDate(day)
      if (date > dueDate) break
      let cursor = startMinute
      const busy = [
        ...input.events.filter((event) => event.date === date).map((event) => ({ start: toMinutes(event.startTime), end: toMinutes(event.endTime) })),
        ...suggestions.filter((item) => item.date === date).map((item) => ({ start: toMinutes(item.startTime), end: toMinutes(item.endTime) })),
      ].sort((a, b) => a.start - b.start)
      while (cursor < endMinute && remaining > 0) {
        const duration = Math.min(90, remaining)
        const conflict = busy.find((slot) => cursor < slot.end && cursor + duration > slot.start)
        if (conflict) { cursor = conflict.end; continue }
        if (cursor + duration > endMinute) break
        suggestions.push({
          id: `${task.id}-${date}-${cursor}`, taskId: task.id, title: task.title,
          date, startTime: toTime(cursor), endTime: toTime(cursor + duration), durationMinutes: duration,
        })
        busy.push({ start: cursor, end: cursor + duration })
        busy.sort((a, b) => a.start - b.start)
        remaining -= duration
        cursor += duration + input.breakMinutes
      }
    }
    if (remaining > 0) unallocatedTaskIds.push(task.id)
  }
  return { suggestions: suggestions.sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)), unallocatedTaskIds }
}
