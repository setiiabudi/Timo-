import { useState } from 'react'
import type { Expense } from '../domain/types'
import { todayISO } from '../domain/dates'
import { Dialog } from './UI'

const nowTime = () => `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`

export function ExpenseForm({ expense, onClose, onSave }: { expense?: Expense; onClose: () => void; onSave: (expense: Expense) => void }) {
  const [amount, setAmount] = useState(expense ? String(expense.amount) : '')
  const [purpose, setPurpose] = useState(expense?.purpose ?? '')
  const [category, setCategory] = useState(expense?.category ?? 'Food')
  const [date, setDate] = useState(expense?.date ?? todayISO())
  const [time, setTime] = useState(expense?.time ?? nowTime())
  const [notes, setNotes] = useState(expense?.notes ?? '')
  const [error, setError] = useState('')
  return <Dialog title={expense ? 'Edit expense' : 'Add an expense'} onClose={onClose} className="form-dialog expense-form-dialog">
    <form className="form-stack" onSubmit={(event) => {
      event.preventDefault()
      const parsed = Number(amount)
      if (!Number.isFinite(parsed) || parsed <= 0 || !purpose.trim()) { setError('Enter an amount above zero and a short purpose.'); return }
      onSave({ id: expense?.id ?? `expense-${Date.now()}`, amount: parsed, purpose: purpose.trim(), category, date, time, notes: notes.trim() })
    }}>
      <label className="field"><span>Amount <b>*</b></span><div className="currency-input"><span>Rp</span><input autoFocus required type="number" inputMode="numeric" min="1" step="1" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="25.000" /></div></label>
      <label className="field"><span>What was it for? <b>*</b></span><input required value={purpose} onChange={(event) => setPurpose(event.target.value)} placeholder="e.g. Lunch" /></label>
      <label className="field"><span>Category <small>Optional</small></span><select value={category} onChange={(event) => setCategory(event.target.value)}><option>Food</option><option>Transport</option><option>Study</option><option>Personal</option><option>Other</option></select></label>
      <div className="field-row"><label className="field"><span>Date</span><input type="date" required value={date} onChange={(event) => setDate(event.target.value)} /></label><label className="field"><span>Time</span><input type="time" required value={time} onChange={(event) => setTime(event.target.value)} /></label></div>
      <label className="field"><span>Notes <small>Optional</small></span><textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Anything you want to remember" /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button className="button button-secondary" type="button" onClick={onClose}>Cancel</button><button className="button button-primary" type="submit">{expense ? 'Save changes' : 'Add expense'}</button></div>
    </form>
  </Dialog>
}
