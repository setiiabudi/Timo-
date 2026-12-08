import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MultiDeviceNotice } from '../auth/multi-device-coordinator'
import { MultiDeviceConflictNotice } from './MultiDeviceConflictNotice'

const notice: MultiDeviceNotice = { sessionId: 'selected-session', revision: 4 }
const labels = {
  en: {
    trigger: 'Another device saved changes. Is this you?',
    question: 'Is this you?',
    keep: 'Yes, keep both sessions',
    no: 'No, review this session',
    later: 'Not now',
    confirmTitle: 'Sign out the other session?',
    cancel: 'Cancel',
    revoke: 'Sign out this session',
    busy: 'Signing out…',
    error: 'Could not sign out this session. Check your connection and try again.',
    retry: 'Try again',
    close: 'Close dialog',
  },
  id: {
    trigger: 'Perangkat lain menyimpan perubahan. Apakah ini kamu?',
    question: 'Apakah ini kamu?',
    keep: 'Ya, pertahankan kedua sesi',
    no: 'Bukan, tinjau sesi ini',
    later: 'Nanti saja',
    confirmTitle: 'Keluarkan sesi lain?',
    cancel: 'Batal',
    revoke: 'Keluarkan sesi ini',
    busy: 'Mengeluarkan sesi…',
    error: 'Sesi ini belum dapat dikeluarkan. Periksa koneksi lalu coba lagi.',
    retry: 'Coba lagi',
    close: 'Tutup dialog',
  },
}

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function setup(language: 'en' | 'id' = 'en', selected: MultiDeviceNotice | null = notice) {
  const props = {
    notice: selected,
    language,
    onKeep: vi.fn(),
    onDismiss: vi.fn(),
    onRevokeDevice: vi.fn<(sessionId: string) => Promise<void>>().mockResolvedValue(undefined),
  }
  return { ...render(<MultiDeviceConflictNotice {...props} />), props }
}

function openConfirmation(language: 'en' | 'id' = 'en') {
  fireEvent.click(screen.getByRole('button', { name: labels[language].trigger }))
  fireEvent.click(screen.getByRole('button', { name: labels[language].no }))
  return screen.getByRole('dialog', { name: labels[language].confirmTitle })
}

describe('MultiDeviceConflictNotice', () => {
  it('keeps an empty polite live region mounted before a notice arrives without stealing focus', () => {
    const { props, rerender, container } = setup('en', null)
    const region = screen.getByRole('status')
    expect(region.getAttribute('aria-live')).toBe('polite')
    expect(region.textContent).toBe('')
    expect(screen.queryByRole('button')).toBeNull()
    expect(container.querySelector('.multi-device-notice')).toBe(region)
    rerender(<MultiDeviceConflictNotice {...props} notice={notice} />)
    expect(screen.getByRole('status')).toBe(region)
    expect(within(region).getByRole('button', { name: labels.en.trigger })).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).not.toBe(screen.getByRole('button', { name: labels.en.trigger }))
  })

  it.each(['en', 'id'] as const)('keeps both sessions only after the explicit Yes choice in %s', (language) => {
    const { props } = setup(language)
    fireEvent.click(screen.getByRole('button', { name: labels[language].trigger }))
    expect(screen.getByRole('dialog', { name: labels[language].question })).toBeTruthy()
    expect(screen.getByRole('button', { name: labels[language].close })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: labels[language].keep }))
    expect(props.onKeep).toHaveBeenCalledOnce()
    expect(props.onDismiss).not.toHaveBeenCalled()
    expect(props.onRevokeDevice).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it.each(['en', 'id'] as const)('requires a second dialog and cancellation never revokes in %s', (language) => {
    const { props } = setup(language)
    const dialog = openConfirmation(language)
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(within(dialog).getByRole('button', { name: labels[language].close })).toBeTruthy()
    expect(within(dialog).getByRole('button', { name: labels[language].revoke }).classList.contains('button-danger-quiet')).toBe(true)
    expect(props.onRevokeDevice).not.toHaveBeenCalled()
    expect(props.onDismiss).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('button', { name: labels[language].cancel }))
    expect(props.onDismiss).toHaveBeenCalledOnce()
    expect(props.onKeep).not.toHaveBeenCalled()
    expect(props.onRevokeDevice).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('dismisses explicitly with Not now without treating the session as revoked', () => {
    const { props } = setup()
    fireEvent.click(screen.getByRole('button', { name: labels.en.trigger }))
    fireEvent.click(screen.getByRole('button', { name: labels.en.later }))
    expect(props.onDismiss).toHaveBeenCalledOnce()
    expect(props.onRevokeDevice).not.toHaveBeenCalled()
    expect(props.onKeep).not.toHaveBeenCalled()
  })

  it.each(['en', 'id'] as const)('shows busy state and dismisses only after selected-session revocation resolves in %s', async (language) => {
    const { props } = setup(language)
    let resolve!: () => void
    props.onRevokeDevice.mockReturnValue(new Promise<void>((done) => { resolve = done }))
    openConfirmation(language)
    const confirm = screen.getByRole('button', { name: labels[language].revoke })
    fireEvent.click(confirm)
    fireEvent.click(confirm)
    expect(props.onRevokeDevice).toHaveBeenCalledExactlyOnceWith('selected-session')
    expect(props.onDismiss).not.toHaveBeenCalled()
    const busy = screen.getByRole('button', { name: labels[language].busy }) as HTMLButtonElement
    expect(busy.disabled).toBe(true)
    expect(busy.getAttribute('aria-busy')).toBe('true')
    expect((screen.getByRole('button', { name: labels[language].cancel }) as HTMLButtonElement).disabled).toBe(true)
    await act(async () => resolve())
    expect(props.onDismiss).toHaveBeenCalledOnce()
    expect(props.onKeep).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it.each(['en', 'id'] as const)('retains a localized error and retry after rejection in %s without exposing exceptions', async (language) => {
    const { props } = setup(language)
    props.onRevokeDevice.mockRejectedValueOnce(new Error('secret raw exception SQL auth token'))
    openConfirmation(language)
    fireEvent.click(screen.getByRole('button', { name: labels[language].revoke }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe(labels[language].error))
    expect(document.body.textContent).not.toContain('secret raw exception')
    expect(props.onDismiss).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog', { name: labels[language].confirmTitle })).toBeTruthy()
    // Closing is not a decision, and reopening must not discard the failure.
    fireEvent.click(screen.getByRole('button', { name: labels[language].close }))
    expect(props.onDismiss).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toBe(labels[language].error)
    fireEvent.click(screen.getByRole('button', { name: labels[language].trigger }))
    expect(screen.getByRole('alert').textContent).toBe(labels[language].error)
    fireEvent.click(screen.getByRole('button', { name: labels[language].retry }))
    await waitFor(() => expect(props.onDismiss).toHaveBeenCalledOnce())
    expect(props.onRevokeDevice.mock.calls).toEqual([['selected-session'], ['selected-session']])
  })

  it('locks the target selected when opening even if another notice arrives during either dialog', async () => {
    const { props, rerender } = setup()
    fireEvent.click(screen.getByRole('button', { name: labels.en.trigger }))
    rerender(<MultiDeviceConflictNotice {...props} notice={{ sessionId: 'session-2', revision: 5 }} />)
    fireEvent.click(screen.getByRole('button', { name: labels.en.no }))
    rerender(<MultiDeviceConflictNotice {...props} notice={{ sessionId: 'session-3', revision: 6 }} />)
    fireEvent.click(screen.getByRole('button', { name: labels.en.revoke }))
    await waitFor(() => expect(props.onDismiss).toHaveBeenCalledOnce())
    expect(props.onRevokeDevice).toHaveBeenCalledExactlyOnceWith('selected-session')
  })

  it('does not change the selected target on a retry after a different notice arrives', async () => {
    const { props, rerender } = setup()
    props.onRevokeDevice.mockRejectedValueOnce(new Error('network failed'))
    openConfirmation()
    fireEvent.click(screen.getByRole('button', { name: labels.en.revoke }))
    await screen.findByRole('alert')
    rerender(<MultiDeviceConflictNotice {...props} notice={{ sessionId: 'session-2', revision: 5 }} />)
    fireEvent.click(screen.getByRole('button', { name: labels.en.retry }))
    await waitFor(() => expect(props.onDismiss).toHaveBeenCalledOnce())
    expect(props.onRevokeDevice.mock.calls).toEqual([['selected-session'], ['selected-session']])
  })

  it('allows Escape while busy and reopens the in-flight target without starting another request', async () => {
    const { props, rerender } = setup()
    let resolve!: () => void
    props.onRevokeDevice.mockReturnValue(new Promise<void>((done) => { resolve = done }))
    openConfirmation()
    fireEvent.click(screen.getByRole('button', { name: labels.en.revoke }))
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { bubbles: true, cancelable: true }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: labels.en.trigger }))
    expect(props.onDismiss).not.toHaveBeenCalled()
    rerender(<MultiDeviceConflictNotice {...props} notice={{ sessionId: 'session-2', revision: 5 }} />)
    fireEvent.click(screen.getByRole('button', { name: labels.en.trigger }))
    expect(screen.getByRole('dialog', { name: labels.en.confirmTitle })).toBeTruthy()
    expect((screen.getByRole('button', { name: labels.en.busy }) as HTMLButtonElement).disabled).toBe(true)
    expect(props.onRevokeDevice).toHaveBeenCalledExactlyOnceWith('selected-session')
    await act(async () => resolve())
    expect(props.onDismiss).toHaveBeenCalledOnce()
  })

  it('focuses safe choices, supports keyboard activation, and restores focus on Escape without discarding the notice', async () => {
    const user = userEvent.setup()
    const { props } = setup()
    const trigger = screen.getByRole('button', { name: labels.en.trigger })
    trigger.focus()
    await user.keyboard('{Enter}')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: labels.en.later }))
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { bubbles: true, cancelable: true }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(trigger)
    expect(props.onDismiss).not.toHaveBeenCalled()
    expect(props.onRevokeDevice).not.toHaveBeenCalled()
    openConfirmation()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: labels.en.cancel }))
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { bubbles: true, cancelable: true }))
    expect(document.activeElement).toBe(trigger)
    expect(props.onDismiss).not.toHaveBeenCalled()
    expect(props.onRevokeDevice).not.toHaveBeenCalled()
  })

  it('ignores a late successful operation after the notice component unmounts', async () => {
    const { props, unmount } = setup()
    let resolve!: () => void
    props.onRevokeDevice.mockReturnValue(new Promise<void>((done) => { resolve = done }))
    openConfirmation()
    fireEvent.click(screen.getByRole('button', { name: labels.en.revoke }))
    unmount()
    await act(async () => resolve())
    expect(props.onDismiss).not.toHaveBeenCalled()
    expect(props.onKeep).not.toHaveBeenCalled()
  })
})
