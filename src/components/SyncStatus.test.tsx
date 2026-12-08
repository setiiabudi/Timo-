import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SyncStatus } from './SyncStatus'

describe('SyncStatus', () => {
  it('shows a persistent localized unsynced error and a retry action', () => {
    const retry = vi.fn()
    render(<SyncStatus language="id" status="error" pendingCount={2} cacheError={false} isClearing={false} resetNotice={false} onRetry={retry} onDismissReset={() => undefined} />)
    expect(screen.getByRole('status').textContent).toContain('Belum tersinkron')
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }))
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it('warns when pending edits have no recovery cache and explains a remote clear in English', () => {
    const dismiss = vi.fn()
    render(<SyncStatus language="en" status="syncing" pendingCount={1} cacheError isClearing={false} resetNotice onRetry={() => undefined} onDismissReset={dismiss} />)
    expect(screen.getByText(/Do not close this page/i)).toBeTruthy()
    expect(screen.getByText(/cleared on another device/i)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(dismiss).toHaveBeenCalledTimes(1)
  })
})
