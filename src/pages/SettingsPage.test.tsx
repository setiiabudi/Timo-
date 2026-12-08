import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DeviceSession } from '../auth/device-sessions'
import { createEmptyData } from '../data/seed'
import { getSettingsCopy } from '../domain/settings-copy'
import type { LanguagePreference, UserSettings } from '../domain/types'
import { SettingsPage } from './SettingsPage'

afterEach(() => cleanup())

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
})

type SaveResult = { ok: true } | { ok: false; error: string }

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: Error) => void
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

const devices: DeviceSession[] = [
  { sessionId: 'current', label: 'Chrome on Windows', lastSeenAt: '2026-12-07T10:00:00Z', revokedAt: null },
  { sessionId: 'phone', label: 'Safari on iOS', lastSeenAt: '2026-12-06T09:00:00Z', revokedAt: null },
  { sessionId: 'tablet', label: 'Firefox on Android', lastSeenAt: '2026-12-05T08:00:00Z', revokedAt: null },
  { sessionId: 'revoked', label: 'Old laptop', lastSeenAt: '2026-12-04T08:00:00Z', revokedAt: '2026-12-05T08:00:00Z' },
]

function makeProps(language: LanguagePreference = 'en') {
  const data = createEmptyData()
  data.settings.language = language
  data.settings.email = 'stale-local-email'
  return {
    data,
    settings: data.settings,
    authEmail: 'verified@example.edu',
    devices,
    currentSessionId: 'current',
    devicesStatus: 'ready' as 'loading' | 'ready' | 'error',
    onRefreshDevices: vi.fn(async () => {}),
    onSave: vi.fn((_settings: UserSettings): Promise<SaveResult> => Promise.resolve({ ok: true })),
    onClearLearningHistory: vi.fn(),
    onSignOut: vi.fn(async () => {}),
    onRevokeDevice: vi.fn(async (_sessionId: string) => {}),
    onClearWorkspace: vi.fn(async () => {}),
    notify: vi.fn(),
  }
}

function openSecurity(language: LanguagePreference) {
  fireEvent.click(screen.getByRole('button', { name: getSettingsCopy(language).categories.security.label }))
}

const labels = {
  en: {
    current: 'This device', other: 'Other device', revoke: 'Revoke session: Safari on iOS',
    revokeTitle: 'Revoke this device session?', revokeConfirm: 'Revoke selected session', cancel: 'Cancel',
    loading: 'Loading device sessions…', empty: 'No device sessions to display.',
    listError: 'Device sessions could not be loaded. Try again.', retry: 'Retry',
    revokeError: 'This session could not be revoked. Try again.',
    signOut: 'Sign out of this device', signOutError: 'Sign-out failed. Try again.',
    clear: 'Clear workspace', clearTitle: 'Permanently clear your workspace?',
    acknowledge: 'I understand that my synced Timo workspace data will be permanently cleared. My account will not be deleted.',
    confirmLabel: 'Type CLEAR to confirm workspace clearing', word: 'CLEAR',
    clearConfirm: 'Permanently clear workspace', keep: 'Keep my workspace',
    clearError: 'Your workspace could not be cleared. Your account is unchanged. Try again.',
    clearSuccess: 'Your workspace has been cleared. Your account is still active.',
    saveError: 'Your settings could not be saved. Try again.',
    emailNote: 'This is your Supabase Auth email. Changing it requires a separate verified email-change flow, which is not available in these settings.',
  },
  id: {
    current: 'Perangkat ini', other: 'Perangkat lain', revoke: 'Cabut sesi: Safari on iOS',
    revokeTitle: 'Cabut sesi perangkat ini?', revokeConfirm: 'Cabut sesi yang dipilih', cancel: 'Batal',
    loading: 'Memuat sesi perangkat…', empty: 'Belum ada sesi perangkat untuk ditampilkan.',
    listError: 'Sesi perangkat tidak dapat dimuat. Coba lagi.', retry: 'Coba lagi',
    revokeError: 'Sesi ini tidak dapat dicabut. Coba lagi.',
    signOut: 'Keluar dari perangkat ini', signOutError: 'Gagal keluar. Coba lagi.',
    clear: 'Kosongkan ruang kerja', clearTitle: 'Kosongkan ruang kerjamu secara permanen?',
    acknowledge: 'Saya memahami bahwa data ruang kerja Timo yang tersinkron akan dikosongkan secara permanen. Akun saya tidak akan dihapus.',
    confirmLabel: 'Ketik KOSONGKAN untuk mengonfirmasi pengosongan ruang kerja', word: 'KOSONGKAN',
    clearConfirm: 'Kosongkan ruang kerja permanen', keep: 'Pertahankan ruang kerjaku',
    clearError: 'Ruang kerjamu tidak dapat dikosongkan. Akunmu tidak berubah. Coba lagi.',
    clearSuccess: 'Ruang kerjamu telah dikosongkan. Akunmu tetap aktif.',
    saveError: 'Pengaturanmu tidak dapat disimpan. Coba lagi.',
    emailNote: 'Ini adalah email Supabase Auth milikmu. Perubahannya memerlukan alur perubahan email terverifikasi terpisah yang belum tersedia di pengaturan ini.',
  },
}

describe.each(['en', 'id'] as const)('SettingsPage authenticated workspace (%s)', (language) => {
  const copy = getSettingsCopy(language)
  const l = labels[language]

  function prepareClear() {
    openSecurity(language)
    fireEvent.click(screen.getByRole('button', { name: l.clear }))
    const dialog = screen.getByRole('dialog', { name: l.clearTitle }) as HTMLDialogElement
    return {
      dialog,
      acknowledge: within(dialog).getByLabelText(l.acknowledge),
      confirmation: within(dialog).getByLabelText(l.confirmLabel),
      confirm: within(dialog).getByRole('button', { name: l.clearConfirm }) as HTMLButtonElement,
    }
  }

  it('keeps all nine categories and exposes only the read-only authenticated email', () => {
    const props = makeProps(language)
    const { container } = render(<SettingsPage {...props} />)
    for (const category of Object.values(copy.categories)) {
      expect(screen.getByRole('button', { name: category.label })).toBeTruthy()
    }
    const email = screen.getByLabelText(copy.profile.email) as HTMLInputElement
    expect(email.value).toBe(props.authEmail)
    expect(email.readOnly).toBe(true)
    expect(email.getAttribute('aria-describedby')).toBeTruthy()
    expect(screen.getByText(l.emailNote)).toBeTruthy()
    expect(container.textContent).not.toContain(props.settings.email)
    fireEvent.click(screen.getByRole('button', { name: copy.categories.calendar.label }))
    expect(container.querySelector('.settings-category-header .calendar-glyph')).not.toBeNull()
    openSecurity(language)
    expect(screen.getAllByText(props.authEmail).length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText(l.emailNote)).toBeTruthy()
    expect(container.textContent).not.toContain(props.settings.email)
  })

  it('awaits the real save result before reporting success without an artificial timer', async () => {
    const props = makeProps(language)
    const pending = deferred<SaveResult>()
    props.onSave.mockReturnValue(pending.promise)
    render(<SettingsPage {...props} />)
    fireEvent.change(screen.getByLabelText(copy.profile.fullName), { target: { value: 'Nadia Putri' } })
    fireEvent.click(screen.getAllByRole('button', { name: copy.saveChanges })[0])
    expect(props.onSave).toHaveBeenCalledTimes(1)
    expect(props.onSave).toHaveBeenCalledWith(expect.objectContaining({ displayName: 'Nadia Putri', email: props.authEmail }))
    expect(props.notify).not.toHaveBeenCalled()
    expect((screen.getAllByRole('button', { name: copy.saving })[0] as HTMLButtonElement).disabled).toBe(true)
    await act(async () => pending.resolve({ ok: true }))
    expect(props.notify).toHaveBeenCalledWith(copy.savedToast)
  })

  it('keeps the typed draft after a returned save failure and can discard it', async () => {
    const props = makeProps(language)
    props.onSave.mockResolvedValue({ ok: false, error: 'Settings conflict' })
    render(<SettingsPage {...props} />)
    fireEvent.change(screen.getByLabelText(copy.profile.fullName), { target: { value: 'My unsaved name' } })
    fireEvent.click(screen.getAllByRole('button', { name: copy.saveChanges })[0])
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Settings conflict'))
    expect((screen.getByLabelText(copy.profile.fullName) as HTMLInputElement).value).toBe('My unsaved name')
    expect(props.notify).not.toHaveBeenCalled()
    fireEvent.click(screen.getAllByRole('button', { name: copy.discardChanges })[0])
    expect((screen.getByLabelText(copy.profile.fullName) as HTMLInputElement).value).toBe('')
  })

  it('shows a localized save rejection without losing the form', async () => {
    const props = makeProps(language)
    props.onSave.mockRejectedValue(new Error('Network details should not leak'))
    render(<SettingsPage {...props} />)
    fireEvent.change(screen.getByLabelText(copy.profile.fullName), { target: { value: 'Keep this name' } })
    fireEvent.click(screen.getAllByRole('button', { name: copy.saveChanges })[0])
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain(l.saveError))
    expect((screen.getByLabelText(copy.profile.fullName) as HTMLInputElement).value).toBe('Keep this name')
    expect(props.notify).not.toHaveBeenCalled()
  })

  it('preserves dirty fields while merging remote updates to untouched fields, including nested student fields', () => {
    const props = makeProps(language)
    const { rerender } = render(<SettingsPage {...props} />)
    fireEvent.change(screen.getByLabelText(copy.profile.fullName), { target: { value: 'Local name' } })
    fireEvent.change(screen.getByLabelText(copy.profile.institution), { target: { value: 'Local university' } })
    const incoming = {
      ...props.settings, displayName: 'Remote name', bio: 'Remote bio',
      studentInfo: { ...props.settings.studentInfo, institution: 'Remote university', major: 'Remote major' },
    }
    rerender(<SettingsPage {...props} settings={incoming} />)
    expect((screen.getByLabelText(copy.profile.fullName) as HTMLInputElement).value).toBe('Local name')
    expect((screen.getByLabelText(copy.profile.bio) as HTMLTextAreaElement).value).toBe('Remote bio')
    expect((screen.getByLabelText(copy.profile.institution) as HTMLInputElement).value).toBe('Local university')
    expect((screen.getByLabelText(copy.profile.major) as HTMLInputElement).value).toBe('Remote major')
    expect(screen.getByText(copy.unsavedBanner)).toBeTruthy()
  })

  it('labels current and other sessions and never offers current-session revocation', () => {
    render(<SettingsPage {...makeProps(language)} />)
    openSecurity(language)
    const current = screen.getByText(devices[0].label).closest('li')!
    expect(within(current).getByText(l.current)).toBeTruthy()
    expect(within(current).queryByRole('button')).toBeNull()
    expect(screen.getAllByText(l.other)).toHaveLength(2)
    expect(screen.queryByText('Old laptop')).toBeNull()
    expect(screen.getAllByRole('button', { name: language === 'id' ? /^Cabut sesi:/ : /^Revoke session:/ })).toHaveLength(2)
  })

  it('cancels revocation without calling any mutation', () => {
    const props = makeProps(language)
    render(<SettingsPage {...props} />)
    openSecurity(language)
    fireEvent.click(screen.getByRole('button', { name: l.revoke }))
    const dialog = screen.getByRole('dialog', { name: l.revokeTitle })
    expect(within(dialog).getByText('Safari on iOS')).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: l.cancel }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(props.onRevokeDevice).not.toHaveBeenCalled()
    expect(props.onSignOut).not.toHaveBeenCalled()
  })

  it('revokes only the explicitly selected session and waits for completion', async () => {
    const props = makeProps(language)
    const pending = deferred<void>()
    props.onRevokeDevice.mockReturnValue(pending.promise)
    render(<SettingsPage {...props} />)
    openSecurity(language)
    fireEvent.click(screen.getByRole('button', { name: l.revoke }))
    const dialog = screen.getByRole('dialog', { name: l.revokeTitle })
    fireEvent.click(within(dialog).getByRole('button', { name: l.revokeConfirm }))
    expect(props.onRevokeDevice).toHaveBeenCalledExactlyOnceWith('phone')
    expect(props.onSignOut).not.toHaveBeenCalled()
    expect(props.notify).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeTruthy()
    await act(async () => pending.resolve())
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(props.notify).toHaveBeenCalledTimes(1)
  })

  it('keeps a failed revocation open with a localized retryable error', async () => {
    const props = makeProps(language)
    props.onRevokeDevice.mockRejectedValueOnce(new Error('Server unavailable'))
    render(<SettingsPage {...props} />)
    openSecurity(language)
    fireEvent.click(screen.getByRole('button', { name: l.revoke }))
    const dialog = screen.getByRole('dialog', { name: l.revokeTitle })
    fireEvent.click(within(dialog).getByRole('button', { name: l.revokeConfirm }))
    await waitFor(() => expect(within(dialog).getByRole('alert').textContent).toContain(l.revokeError))
    expect(props.notify).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('button', { name: l.revokeConfirm }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(props.onRevokeDevice.mock.calls).toEqual([['phone'], ['phone']])
  })

  it('renders loading, empty, and error device states and handles retry rejection', async () => {
    const props = makeProps(language)
    const { rerender } = render(<SettingsPage {...props} devicesStatus="loading" />)
    openSecurity(language)
    expect(screen.getByText(l.loading)).toBeTruthy()
    expect(screen.queryByRole('button', { name: l.revoke })).toBeNull()
    rerender(<SettingsPage {...props} devices={[]} />)
    expect(screen.getByText(l.empty)).toBeTruthy()
    rerender(<SettingsPage {...props} devicesStatus="error" />)
    expect(screen.getByText(l.listError)).toBeTruthy()
    props.onRefreshDevices.mockRejectedValueOnce(new Error('Offline'))
    fireEvent.click(screen.getByRole('button', { name: l.retry }))
    await waitFor(() => expect(props.onRefreshDevices).toHaveBeenCalledTimes(1))
    await waitFor(() => expect((screen.getByRole('button', { name: l.retry }) as HTMLButtonElement).disabled).toBe(false))
    expect(screen.getByText(l.listError)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: l.retry }))
    await waitFor(() => expect(props.onRefreshDevices).toHaveBeenCalledTimes(2))
  })

  it('uses real local sign-out without workspace clearing or revocation', async () => {
    const props = makeProps(language)
    const pending = deferred<void>()
    props.onSignOut.mockReturnValue(pending.promise)
    render(<SettingsPage {...props} />)
    openSecurity(language)
    fireEvent.click(screen.getByRole('button', { name: l.signOut }))
    expect(props.onSignOut).toHaveBeenCalledTimes(1)
    expect(props.onClearWorkspace).not.toHaveBeenCalled()
    expect(props.onRevokeDevice).not.toHaveBeenCalled()
    await act(async () => pending.resolve())
  })

  it('reports sign-out failure in the current language', async () => {
    const props = makeProps(language)
    props.onSignOut.mockRejectedValue(new Error('Sign-out transport failed'))
    render(<SettingsPage {...props} />)
    openSecurity(language)
    fireEvent.click(screen.getByRole('button', { name: l.signOut }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain(l.signOutError))
  })

  it('cancels workspace clearing without any action', () => {
    const props = makeProps(language)
    render(<SettingsPage {...props} />)
    const { dialog } = prepareClear()
    fireEvent.click(within(dialog).getByRole('button', { name: l.keep }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(props.onClearWorkspace).not.toHaveBeenCalled()
    expect(props.onSignOut).not.toHaveBeenCalled()
  })

  it('honors native dialog cancellation without mutating a session or workspace', () => {
    const props = makeProps(language)
    render(<SettingsPage {...props} />)
    const { dialog } = prepareClear()
    fireEvent(dialog, new Event('cancel', { bubbles: true, cancelable: true }))
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: l.revoke }))
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { bubbles: true, cancelable: true }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(props.onClearWorkspace).not.toHaveBeenCalled()
    expect(props.onRevokeDevice).not.toHaveBeenCalled()
    expect(props.onSignOut).not.toHaveBeenCalled()
  })

  it('requires checkbox and confirmation word, then reports success only after cloud clearing resolves', async () => {
    const props = makeProps(language)
    const pending = deferred<void>()
    props.onClearWorkspace.mockReturnValue(pending.promise)
    render(<SettingsPage {...props} />)
    const { dialog, acknowledge, confirmation, confirm } = prepareClear()
    expect(confirm.disabled).toBe(true)
    fireEvent.change(confirmation, { target: { value: l.word } })
    expect(confirm.disabled).toBe(true)
    fireEvent.click(acknowledge)
    expect(confirm.disabled).toBe(false)
    fireEvent.change(confirmation, { target: { value: 'wrong' } })
    expect(confirm.disabled).toBe(true)
    fireEvent.change(confirmation, { target: { value: l.word } })
    fireEvent.click(confirm)
    expect(props.onClearWorkspace).toHaveBeenCalledTimes(1)
    expect(props.onSignOut).not.toHaveBeenCalled()
    expect(props.onRevokeDevice).not.toHaveBeenCalled()
    expect(props.notify).not.toHaveBeenCalled()
    expect(dialog.open).toBe(true)
    expect(confirm.disabled).toBe(true)
    await act(async () => pending.resolve())
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(props.notify).toHaveBeenCalledExactlyOnceWith(l.clearSuccess)
    expect(props.onSignOut).not.toHaveBeenCalled()
  })

  it('keeps the workspace confirmation and typed word after cloud failure, allowing retry', async () => {
    const props = makeProps(language)
    props.onClearWorkspace.mockRejectedValueOnce(new Error('Cloud unavailable'))
    render(<SettingsPage {...props} />)
    const { dialog, acknowledge, confirmation, confirm } = prepareClear()
    fireEvent.click(acknowledge)
    fireEvent.change(confirmation, { target: { value: l.word } })
    fireEvent.click(confirm)
    await waitFor(() => expect(within(dialog).getByRole('alert').textContent).toContain(l.clearError))
    expect((confirmation as HTMLInputElement).value).toBe(l.word)
    expect((acknowledge as HTMLInputElement).checked).toBe(true)
    expect(props.notify).not.toHaveBeenCalled()
    expect(props.onSignOut).not.toHaveBeenCalled()
    fireEvent.click(confirm)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(props.onClearWorkspace).toHaveBeenCalledTimes(2)
  })

  it('describes authenticated cloud data honestly in Profile, Privacy, and Help', () => {
    const props = makeProps(language)
    const { container } = render(<SettingsPage {...props} />)
    expect(copy.profile.pictureDesc).toMatch(language === 'en' ? /account|sync/i : /akun|sinkron/i)
    fireEvent.click(screen.getByRole('button', { name: copy.categories.privacy.label }))
    expect(copy.privacy.dataOverviewDesc).toMatch(/Supabase/)
    expect(copy.privacy.accountDataDesc).toMatch(language === 'en' ? /not delete your account/ : /tidak menghapus akun/)
    expect(container.textContent).not.toMatch(/Nothing is uploaded|disimpan secara lokal di browser ini|all local data/i)
    fireEvent.click(screen.getByRole('button', { name: copy.categories.help.label }))
    expect(container.textContent).toMatch(/Supabase/)
    expect(container.textContent).not.toMatch(/timo-data-v1|Everything is saved|Semua data disimpan di localStorage/)
  })

  it('has no detectable structural accessibility violations in profile or security confirmations', async () => {
    const { container } = render(<main><SettingsPage {...makeProps(language)} /></main>)
    // Restrict this JSDOM audit to structural rules: canvas/text metrics and real
    // keyboard focus, contrast, and layout remain browser-level checks.
    const options = {
      runOnly: {
        type: 'rule' as const,
        values: ['button-name', 'label', 'aria-dialog-name', 'aria-valid-attr', 'aria-valid-attr-value', 'list', 'listitem'],
      },
    }
    expect((await axe.run(container, options)).violations).toEqual([])
    openSecurity(language)
    expect((await axe.run(container, options)).violations).toEqual([])
    fireEvent.click(screen.getByRole('button', { name: l.revoke }))
    expect((await axe.run(screen.getByRole('dialog'), options)).violations).toEqual([])
    fireEvent.click(screen.getByRole('button', { name: l.cancel }))
    fireEvent.click(screen.getByRole('button', { name: l.clear }))
    expect((await axe.run(screen.getByRole('dialog'), options)).violations).toEqual([])
  })
})

describe('SettingsPage About narrative regression', () => {
  it.each([
    ['en', 'About Timo', 'Timo was created because students often manage', ['tasks', 'class schedules', 'learning goals', 'expenses', 'calendar', 'Learning Path', 'Smart Study Plan', 'Indonesian Rupiah'], ['Application Version', 'Data Architecture', 'Terms & Privacy Information', 'Terms of Service', 'Privacy Policy Summary', 'Credits & Technology']],
    ['id', 'Tentang Timo', 'Timo dibuat karena mahasiswa sering mengelola', ['tugas', 'jadwal kelas', 'target belajar', 'pengeluaran', 'kalender', 'Learning Path', 'Smart Study Plan', 'rupiah'], ['Versi Aplikasi', 'Arsitektur Data', 'Ketentuan & Informasi Privasi', 'Ketentuan Layanan (Terms of Service)', 'Ringkasan Kebijakan Privasi', 'Kredit & Teknologi']],
  ] as const)('shows the complete %s About narrative without metadata or legal boxes', (language, category, opening, features, removedLabels) => {
    const props = makeProps(language)
    const { container } = render(
      <SettingsPage {...props} />,
    )

    fireEvent.click(screen.getByRole('button', { name: category }))

    expect(container.querySelector('.about-brand-logo')?.getAttribute('src')).toBe('/images/timo-logo.png')

    const copy = getSettingsCopy(language)
    const narrative = container.querySelector('.about-description')?.textContent ?? ''
    expect(narrative).toBe(copy.about.description)
    expect(narrative).toContain(opening)
    for (const feature of features) expect(narrative).toContain(feature)
    expect(copy.categories.about.description.toLowerCase()).not.toMatch(/credit|privacy|privasi|kredit/)
    expect(screen.getByText(copy.categories.about.description)).toBeTruthy()
    for (const label of removedLabels) {
      expect(screen.queryByText(label)).toBeNull()
    }
    expect(container.querySelector('.about-meta-grid')).toBeNull()
    expect(container.querySelector('.about-legal-stack')).toBeNull()
  })
})
