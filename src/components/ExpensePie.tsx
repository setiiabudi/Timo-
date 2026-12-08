import type { Expense } from '../domain/types'
import { formatRupiah } from '../domain/expenses'

export const expensePieColors = ['#2563eb', '#31c8b1', '#f0a62f', '#9773dc', '#dc4c5a', '#0f9f76', '#f472b6', '#64748b']

interface PieSegment { name: string; amount: number; share: number; color: string; dash: number; offset: number }

function buildSegments(expenses: Expense[]): { total: number; segments: PieSegment[] } {
  const total = expenses.reduce((sum, expense) => sum + expense.amount, 0)
  const categories = Object.entries(expenses.reduce<Record<string, number>>((totals, expense) => {
    totals[expense.category] = (totals[expense.category] ?? 0) + expense.amount
    return totals
  }, {})).sort((a, b) => b[1] - a[1])
  const circumference = 2 * Math.PI * 40
  let offset = 0
  const segments = categories.map(([name, amount], index) => {
    const share = total > 0 ? amount / total : 0
    const segment = { name, amount, share, color: expensePieColors[index % expensePieColors.length], dash: share * circumference, offset }
    offset += segment.dash
    return segment
  })
  return { total, segments }
}

export function ExpensePie({ expenses, className = '' }: { expenses: Expense[]; className?: string }) {
  const { total, segments } = buildSegments(expenses)
  const circumference = 2 * Math.PI * 40
  const label = `Expense breakdown by type. ${segments.map((segment) => `${segment.name} ${formatRupiah(segment.amount)} (${Math.round(segment.share * 100)}%)`).join(', ')}`
  return <div className={`expense-pie ${className}`.trim()} role="img" aria-label={label}>
    <svg viewBox="0 0 100 100" aria-hidden="true">
      {segments.map((segment) => <circle key={segment.name} cx="50" cy="50" r="40" fill="none" stroke={segment.color} strokeWidth="17" strokeDasharray={`${segment.dash} ${circumference - segment.dash}`} strokeDashoffset={-segment.offset} transform="rotate(-90 50 50)" />)}
      <circle cx="50" cy="50" r="27" className="expense-pie-hole" />
      <text x="50" y="47" textAnchor="middle" className="expense-pie-value">{formatRupiah(total)}</text>
      <text x="50" y="59" textAnchor="middle" className="expense-pie-label">total</text>
    </svg>
  </div>
}

export function ExpenseLegend({ expenses, className = '' }: { expenses: Expense[]; className?: string }) {
  const { segments } = buildSegments(expenses)
  return <ul className={`expense-legend ${className}`.trim()}>
    {segments.map((segment) => <li key={segment.name}><i style={{ background: segment.color }} aria-hidden="true" /><span className="expense-legend-name">{segment.name}</span><strong>{formatRupiah(segment.amount)}</strong><small>{Math.round(segment.share * 100)}%</small></li>)}
  </ul>
}
