import { describe, expect, it } from 'vitest'
import { buildDailySummary } from './expenses'

describe('daily expense summaries', () => {
  it('totals transactions and identifies the leading categories and spending time', () => {
    const report = buildDailySummary('2026-11-30', [
      { id: '1', amount: 25000, purpose: 'Lunch', category: 'Food', date: '2026-11-30', time: '12:15', notes: '' },
      { id: '2', amount: 10000, purpose: 'Bus', category: 'Transport', date: '2026-11-30', time: '08:00', notes: '' },
      { id: '3', amount: 15000, purpose: 'Coffee', category: 'Food', date: '2026-11-30', time: '15:30', notes: '' },
    ], '2026-12-01T08:00:00')
    expect(report.total).toBe(50000)
    expect(report.transactionCount).toBe(3)
    expect(report.categoryTotals.Food).toBe(40000)
    expect(report.text).toContain('Rp50.000')
    expect(report.text).toContain('Food')
    expect(report.text).toContain('afternoon')
    expect(report.source).toBe('rule-based')
  })
})
