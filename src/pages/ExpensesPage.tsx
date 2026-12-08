import { useEffect, useMemo, useState } from 'react'
import { Pencil, Plus, Sparkles, Trash2, Wallet } from 'lucide-react'
import { CalendarGlyph } from '../components/CalendarGlyph'
import { DashboardArtIcon } from '../components/DashboardArtIcon'
import type { DailyExpenseSummary, Expense, TimoData } from '../domain/types'
import { addDays, dateFromISO, formatClock, formatDate, isoDate, startOfWeek, todayISO } from '../domain/dates'
import { getAppCopy } from '../domain/i18n'
import { buildDailySummary, formatRupiah } from '../domain/expenses'
import { ExpenseForm } from '../components/ExpenseForm'
import { ExpenseLegend, ExpensePie } from '../components/ExpensePie'
import { Badge, Card, Dialog, EmptyState, PageHeading, SectionTitle } from '../components/UI'

type Period = 'Today' | 'This week' | 'This month'

export function ExpensesPage({ data, onSaveExpense, onDeleteExpense, onSaveSummary, notify, initialExpenseId }: {
  data: TimoData; onSaveExpense: (expense: Expense) => void; onDeleteExpense: (id: string) => void
  onSaveSummary: (summary: DailyExpenseSummary) => void; notify: (message: string) => void; initialExpenseId?: string | null
}) {
  const copy = getAppCopy(data.settings.language)
  const [period, setPeriod] = useState<Period>('Today')
  const [category, setCategory] = useState('All categories')
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Expense | null>(null)
  const [deleting, setDeleting] = useState<Expense | null>(null)
  const today = todayISO()
  const yesterday = isoDate(addDays(new Date(), -1))

  useEffect(() => {
    if (!data.settings.notifications || !data.settings.notificationPrefs.dailyExpenseSummary) return
    const entries = data.expenses.filter((expense) => expense.date === yesterday)
    if (entries.length && !data.dailySummaries.some((summary) => summary.date === yesterday)) onSaveSummary(buildDailySummary(yesterday, entries))
  }, [data.dailySummaries, data.expenses, data.settings.notifications, data.settings.notificationPrefs.dailyExpenseSummary, onSaveSummary, yesterday])
  useEffect(() => {
    const match = initialExpenseId ? data.expenses.find((expense) => expense.id === initialExpenseId) : undefined
    if (match) setEditing(match)
  }, [initialExpenseId])

  const rangeStart = period === 'Today' ? today : period === 'This week' ? isoDate(startOfWeek(new Date(), data.settings.weekStartsOn)) : `${today.slice(0, 7)}-01`
  const rangeEnd = today
  const rangeExpenses = data.expenses.filter((expense) => expense.date >= rangeStart && expense.date <= rangeEnd)
  const rangeTotal = rangeExpenses.reduce((sum, expense) => sum + expense.amount, 0)
  const transactions = useMemo(() => [...rangeExpenses].filter((expense) => category === 'All categories' || expense.category === category).filter((expense) => `${expense.purpose} ${expense.category} ${expense.notes}`.toLowerCase().includes(query.toLowerCase())).sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`)), [rangeExpenses, category, query])
  const categories = [...new Set(data.expenses.map((expense) => expense.category))]
  const categoryTotals = rangeExpenses.reduce<Record<string, number>>((totals, expense) => { totals[expense.category] = (totals[expense.category] ?? 0) + expense.amount; return totals }, {})
  const categoryRows = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1])
  const days = period === 'This month'
    ? Array.from({ length: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate() }, (_, index) => isoDate(new Date(new Date().getFullYear(), new Date().getMonth(), index + 1)))
    : Array.from({ length: 7 }, (_, index) => isoDate(addDays(startOfWeek(dateFromISO(today), data.settings.weekStartsOn), index)))
  const chartExpenses = period === 'This month' ? rangeExpenses : data.expenses.filter((expense) => expense.date >= days[0] && expense.date <= days[days.length - 1])
  const dailyTotals = days.map((date) => chartExpenses.filter((expense) => expense.date === date).reduce((sum, expense) => sum + expense.amount, 0))
  const chartMax = Math.max(...dailyTotals, 1)
  const report = data.dailySummaries.find((summary) => summary.date === today) ?? data.dailySummaries.find((summary) => summary.date === yesterday)
  const reportExpenses = report ? data.expenses.filter((expense) => expense.date === report.date) : []

  const saveExpense = (expense: Expense) => { onSaveExpense(expense); setAdding(false); setEditing(null); notify(editing ? 'Expense updated.' : 'Expense added.') }
  const generateReport = () => { onSaveSummary(buildDailySummary(today, data.expenses.filter((expense) => expense.date === today))); notify('Daily spending summary created from your saved transactions.') }

  return <div className="expenses-page">
    <PageHeading title={copy.expenses.title} subtitle={copy.expenses.subtitle} action={<button className="button button-primary" onClick={() => setAdding(true)}><Plus size={18} />{copy.expenses.addExpense}</button>} />
    <div className="expense-period-row"><div className="task-filters" role="group" aria-label="Expense period">{(['Today', 'This week', 'This month'] as const).map((item) => <button key={item} className={`filter-button ${period === item ? 'active' : ''}`} aria-pressed={period === item} onClick={() => setPeriod(item)}>{copy.expenses.periods[item]}</button>)}</div><span className="period-caption"><CalendarGlyph size={15} />{period === 'Today' ? formatDate(today, { weekday: 'long', month: 'long', day: 'numeric' }) : period === 'This week' ? (data.settings.language === 'id' ? 'Minggu ini hingga hari ini' : 'This week through today') : formatDate(today, { month: 'long', year: 'numeric' })}</span></div>
    <div className="expense-overview"><Card className="expense-total-card"><span className="eyebrow">{period === 'Today' ? copy.expenses.spentToday : copy.expenses.spentPeriod(copy.expenses.periods[period])}</span><strong>{formatRupiah(rangeTotal)}</strong><span className="expense-total-meta"><DashboardArtIcon kind="expenses" size={22} />{rangeExpenses.length} {rangeExpenses.length === 1 ? 'transaction' : 'transactions'}</span><span className="expense-orbit" aria-hidden="true"><DashboardArtIcon kind="expenses" size={32} /></span></Card><Card className="expense-chart-card"><SectionTitle title={period === 'This month' ? 'Monthly overview' : period === 'Today' ? 'Spending by category' : 'Daily spending'} action={<Badge tone="blue">{copy.expenses.periods[period]}</Badge>} />
      {!rangeExpenses.length ? <EmptyState title={copy.expenses.chartReady} detail={copy.expenses.chartDetail} /> : period === 'Today'
        ? <div className="expense-today-chart"><ExpensePie expenses={rangeExpenses} className="expense-pie-large" /><ExpenseLegend expenses={rangeExpenses} className="expense-legend-inline" /></div>
        : <div className={`bar-chart ${period === 'This month' ? 'bar-chart-month' : ''}`} role="img" aria-label={`${period} expense chart. ${days.map((day, index) => `${formatDate(day)} ${formatRupiah(dailyTotals[index])}`).join(', ')}`}><div className="chart-bars">{days.map((date, index) => <div className="chart-column" key={date}><div className="chart-track"><i style={{ height: `${Math.max(dailyTotals[index] ? 8 : 0, dailyTotals[index] / chartMax * 100)}%` }} title={`${formatDate(date)}: ${formatRupiah(dailyTotals[index])}`} /></div>{(period !== 'This month' || new Date(date).getDate() % 4 === 1 || date === today) && <small>{period === 'This month' ? new Date(date).getDate() : formatDate(date, { weekday: 'short' })}</small>}</div>)}</div><div className="chart-footer"><span>Low {formatRupiah(Math.min(...dailyTotals))}</span><span>Daily totals · IDR</span><span>High {formatRupiah(Math.max(...dailyTotals))}</span></div></div>}
    </Card></div>
    <div className="expense-content-grid"><Card className="transaction-card"><SectionTitle icon={<DashboardArtIcon kind="expenses" size={28} />} title={copy.expenses.transactions} action={<button className="button button-small button-secondary" onClick={() => setAdding(true)}><Plus size={15} />{copy.expenses.quickAdd}</button>} />
      <div className="transaction-controls"><label className="inline-search"><input aria-label="Search expenses" placeholder={copy.expenses.searchPlaceholder} value={query} onChange={(event) => setQuery(event.target.value)} /></label><select aria-label="Filter expenses by category" value={category} onChange={(event) => setCategory(event.target.value)}><option value="All categories">{copy.expenses.allCategories}</option>{categories.map((item) => <option key={item}>{item}</option>)}</select></div>
       {transactions.length ? <ul className="transaction-list">{transactions.map((expense) => <li key={expense.id}><span className="expense-row-icon"><Wallet size={17} /></span><div className="transaction-name"><strong>{expense.purpose}</strong><small>{expense.category} · {formatDate(expense.date)} · {formatClock(expense.time)}{expense.notes && ` · ${expense.notes}`}</small></div><strong className="transaction-amount">{formatRupiah(expense.amount)}</strong><button className="icon-button small-icon" aria-label={`Edit ${expense.purpose}`} onClick={() => setEditing(expense)}><Pencil size={15} /></button><button className="icon-button small-icon" aria-label={`Delete ${expense.purpose}`} onClick={() => setDeleting(expense)}><Trash2 size={15} /></button></li>)}</ul> : <EmptyState title={query || category !== 'All categories' ? 'No matching expenses' : copy.expenses.emptyTitle} detail={query || category !== 'All categories' ? 'Try another search or category.' : copy.expenses.emptyDetail} action={query || category !== 'All categories' ? <button className="text-action" onClick={() => { setQuery(''); setCategory('All categories') }}>Clear filters</button> : <button className="button button-primary" onClick={() => setAdding(true)}><Plus size={16} />{copy.expenses.addAnExpense}</button>} />}
    </Card><aside className="expense-side-column"><Card className="category-card"><SectionTitle icon={<DashboardArtIcon kind="expenses" size={28} />} title={copy.expenses.byCategory} />{categoryRows.length ? <ul className="category-breakdown">{categoryRows.map(([name, amount], index) => <li key={name}><div><span><i className={`category-color color-${index % 4}`} />{name}</span><strong>{formatRupiah(amount)}</strong></div><progress value={amount} max={Math.max(...categoryRows.map((item) => item[1]))} aria-label={`${name}: ${formatRupiah(amount)}`} /></li>)}</ul> : <p className="muted-copy">{copy.expenses.categoryEmpty}</p>}</Card>
      <Card className="daily-report-card"><SectionTitle icon={<Sparkles size={19} />} title={copy.expenses.dailySummary} action={<Badge tone="muted">{copy.expenses.ruleBased}</Badge>} />{report ? <><span className="eyebrow">{report.date === today ? 'Today · Created on request' : `${formatDate(report.date)} · Created when you opened Timo`}</span><p>{report.text}</p><div className="report-meta"><span>{report.transactionCount} transactions</span><strong>{formatRupiah(report.total)}</strong></div><div className="report-time-list">{reportExpenses.map((expense) => <span key={expense.id}>{formatClock(expense.time)} · {expense.purpose}</span>)}</div></> : <><EmptyState title={copy.expenses.summaryEmptyTitle} detail={copy.expenses.summaryEmptyDetail} /><button className="button button-secondary button-full" onClick={generateReport}>{copy.expenses.createSummary}</button></>}</Card>
    </aside></div>
    {adding && <ExpenseForm onClose={() => setAdding(false)} onSave={saveExpense} />}{editing && <ExpenseForm expense={editing} onClose={() => setEditing(null)} onSave={saveExpense} />}
    {deleting && <Dialog title="Delete expense?" onClose={() => setDeleting(null)}><div className="confirm-delete"><strong>Remove “{deleting.purpose}”?</strong><p>{formatRupiah(deleting.amount)} will be removed from your spending totals and calendar.</p><div><button className="button button-secondary" onClick={() => setDeleting(null)}>Keep expense</button><button className="button button-danger" onClick={() => { onDeleteExpense(deleting.id); setDeleting(null); notify('Expense deleted.') }}>Delete expense</button></div></div></Dialog>}
  </div>
}
