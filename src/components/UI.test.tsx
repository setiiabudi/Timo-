import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Dialog } from './UI'

describe('Dialog', () => {
  it('uses a localized close label and closes through the native cancel action', () => {
    HTMLDialogElement.prototype.showModal = function () { this.open = true }
    HTMLDialogElement.prototype.close = function () { this.open = false }
    const onClose = vi.fn()
    render(<Dialog title="Konfirmasi perangkat" closeLabel="Tutup dialog" onClose={onClose}><p>Perangkat lain</p></Dialog>)
    expect(screen.getByRole('dialog', { name: 'Konfirmasi perangkat' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Tutup dialog' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
