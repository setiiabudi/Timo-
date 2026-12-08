import type { DailyExpenseSummary, Expense } from './types'

export const formatRupiah = (amount: number) => new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0,
}).format(amount).replace(/\s/g, '')

export function buildDailySummary(date: string, expenses: Expense[], generatedAt = new Date().toISOString()): DailyExpenseSummary {
  const categoryTotals = expenses.reduce<Record<string, number>>((totals, expense) => {
    totals[expense.category] = (totals[expense.category] ?? 0) + expense.amount
    return totals
  }, {})
  const total = expenses.reduce((sum, expense) => sum + expense.amount, 0)
  const topCategories = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([category]) => category)
  const times = expenses.reduce<Record<string, number>>((counts, expense) => {
    const hour = Number(expense.time.slice(0, 2))
    const period = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'
    counts[period] = (counts[period] ?? 0) + 1
    return counts
  }, {})
  const busiestTime = Object.entries(times).sort((a, b) => b[1] - a[1])[0]?.[0]
  const categories = topCategories.length > 1 ? `${topCategories[0]} and ${topCategories[1]}` : topCategories[0] ?? 'no categories'
  const text = expenses.length
    ? `You spent ${formatRupiah(total)} across ${expenses.length} ${expenses.length === 1 ? 'transaction' : 'transactions'}. Most of your spending was on ${categories}${busiestTime ? `, with purchases mainly in the ${busiestTime}` : ''}.`
    : 'No expenses were recorded on this day. Add a transaction whenever you are ready.'
  return { date, generatedAt, total, transactionCount: expenses.length, categoryTotals, text, source: 'rule-based' }
}
