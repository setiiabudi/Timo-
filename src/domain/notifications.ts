import { formatClock, formatDate, isoDate, todayISO } from './dates'
import { formatRupiah } from './expenses'
import type { TimoData } from './types'

export interface TimoNotificationItem {
  id: string
  category: 'task' | 'schedule' | 'learning' | 'expense'
  text: string
  page: 'tasks' | 'calendar' | 'learning' | 'expenses'
}

export type BrowserNotificationPermissionState = 'granted' | 'denied' | 'default' | 'unsupported'

export function getBrowserNotificationPermission(): BrowserNotificationPermissionState {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return 'unsupported'
  return Notification.permission
}

function eventTimestamp(date: string, time: string): number {
  const parsed = new Date(`${date}T${time || '00:00'}`)
  return parsed.getTime()
}

export function buildRealNotifications(data: TimoData, now = new Date()): TimoNotificationItem[] {
  const { settings } = data
  if (!settings.notifications) return []

  const prefs = settings.notificationPrefs
  const isId = settings.language === 'id'
  const leadMs = Math.max(15, prefs.reminderLeadMinutes || 4320) * 60_000
  const nowMs = now.getTime()
  const today = todayISO(settings.calendarPrefs.timezone)
  const items: TimoNotificationItem[] = []

  const pendingTasks = data.tasks.filter((task) => task.status === 'pending')

  if (prefs.overdueTaskNotifications) {
    for (const task of pendingTasks) {
      const deadlineMs = new Date(task.deadline).getTime()
      if (Number.isFinite(deadlineMs) && deadlineMs < nowMs) {
        items.push({
          id: `overdue-${task.id}`,
          category: 'task',
          text: isId
            ? `Terlambat: ${task.title} · batas ${formatDate(task.deadline)}`
            : `Overdue: ${task.title} · due ${formatDate(task.deadline)}`,
          page: 'tasks',
        })
      }
    }
  }

  if (prefs.upcomingDeadlineReminders) {
    for (const task of pendingTasks) {
      const deadlineMs = new Date(task.deadline).getTime()
      if (Number.isFinite(deadlineMs) && deadlineMs >= nowMs && deadlineMs - nowMs <= leadMs) {
        items.push({
          id: `deadline-${task.id}`,
          category: 'task',
          text: isId
            ? `${task.title} · tenggat ${formatDate(task.deadline)}`
            : `${task.title} · due ${formatDate(task.deadline)}`,
          page: 'tasks',
        })
      }
    }
  }

  if (prefs.taskReminders) {
    for (const task of pendingTasks) {
      for (const session of task.sessions) {
        const startMs = eventTimestamp(session.date, session.startTime)
        const endMs = eventTimestamp(session.date, session.endTime)
        if (session.date === today && endMs >= nowMs && startMs - nowMs <= leadMs) {
          items.push({
            id: `session-${session.id}`,
            category: 'task',
            text: isId
              ? `Sesi tugas: ${task.title} · ${formatClock(session.startTime)}`
              : `Task session: ${task.title} · ${formatClock(session.startTime)}`,
            page: 'tasks',
          })
        }
      }
    }
  }

  for (const event of data.events) {
    const startMs = eventTimestamp(event.date, event.startTime)
    const endMs = eventTimestamp(event.date, event.endTime)
    if (!Number.isFinite(startMs) || endMs < nowMs || startMs - nowMs > leadMs) continue

    const isClass = event.type === 'Class'
    const isLearning = event.type === 'Study' || event.type === 'Learning' || Boolean(event.learningModuleId)

    if (isClass && prefs.classScheduleReminders) {
      items.push({
        id: `class-${event.id}`,
        category: 'schedule',
        text: isId
          ? `Kelas: ${event.title} · ${event.date === today ? 'Hari ini' : formatDate(event.date)} ${formatClock(event.startTime)}`
          : `Class: ${event.title} · ${event.date === today ? 'Today' : formatDate(event.date)} ${formatClock(event.startTime)}`,
        page: 'calendar',
      })
    } else if (isLearning && prefs.learningScheduleReminders) {
      items.push({
        id: `study-${event.id}`,
        category: 'learning',
        text: isId
          ? `Belajar: ${event.title} · ${event.date === today ? 'Hari ini' : formatDate(event.date)} ${formatClock(event.startTime)}`
          : `Study: ${event.title} · ${event.date === today ? 'Today' : formatDate(event.date)} ${formatClock(event.startTime)}`,
        page: 'calendar',
      })
    } else if (!isClass && !isLearning && prefs.upcomingActivityReminders) {
      items.push({
        id: `activity-${event.id}`,
        category: 'schedule',
        text: isId
          ? `Jadwal: ${event.title} · ${event.date === today ? 'Hari ini' : formatDate(event.date)} ${formatClock(event.startTime)}`
          : `Upcoming: ${event.title} · ${event.date === today ? 'Today' : formatDate(event.date)} ${formatClock(event.startTime)}`,
        page: 'calendar',
      })
    }
  }

  if (prefs.learningProgressReminders && data.learningGoal && data.learningPath.length > 0) {
    const nextModule = data.learningPath.find((module) => module.status === 'In Progress')
      ?? data.learningPath.find((module) => module.status === 'Not Started')
    if (nextModule) {
      items.push({
        id: `learning-progress-${nextModule.id}`,
        category: 'learning',
        text: isId
          ? `Lanjutkan belajar: ${nextModule.title}`
          : `Continue learning: ${nextModule.title}`,
        page: 'learning',
      })
    }
  }

  if (prefs.dailyExpenseSummary) {
    const todayExpenses = data.expenses.filter((expense) => expense.date === today)
    if (todayExpenses.length > 0) {
      const total = todayExpenses.reduce((sum, expense) => sum + expense.amount, 0)
      items.push({
        id: `expense-summary-${today}-${todayExpenses.length}`,
        category: 'expense',
        text: isId
          ? `Pengeluaran hari ini: ${formatRupiah(total)} (${todayExpenses.length} transaksi)`
          : `Today's expenses: ${formatRupiah(total)} (${todayExpenses.length} ${todayExpenses.length === 1 ? 'transaction' : 'transactions'})`,
        page: 'expenses',
      })
    } else {
      const yesterday = isoDate(new Date(nowMs - 86_400_000))
      const summary = data.dailySummaries.find((entry) => entry.date === yesterday)
      if (summary && summary.transactionCount > 0) {
        items.push({
          id: `expense-yesterday-${summary.date}`,
          category: 'expense',
          text: isId
            ? `Ringkasan kemarin: ${formatRupiah(summary.total)} (${summary.transactionCount} transaksi)`
            : `Yesterday's summary: ${formatRupiah(summary.total)} (${summary.transactionCount} ${summary.transactionCount === 1 ? 'transaction' : 'transactions'})`,
          page: 'expenses',
        })
      }
    }
  }

  return items
}
