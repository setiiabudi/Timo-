import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { AuthProvider } from './AuthContext'
import { AuthPage } from './AuthPage'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

function makeClient(overrides: Record<string, unknown> = {}, emitRecovery = false) {
  const auth = {
    getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
    onAuthStateChange: vi.fn((listener: (event: string, session: unknown) => void) => {
      if (emitRecovery) {
        const session = {
          access_token: 'header.eyJzZXNzaW9uX2lkIjoic2Vzc2lvbi0xIn0.signature',
          user: { id: 'user-1', email: 'student@example.com', email_confirmed_at: '2026-12-07T00:00:00.000Z' },
        }
        queueMicrotask(() => listener('PASSWORD_RECOVERY', session))
      }
      return { data: { subscription: { unsubscribe: vi.fn() } } }
    }),
    signInWithPassword: vi.fn().mockResolvedValue({ data: { session: null, user: null }, error: null }),
    signUp: vi.fn().mockResolvedValue({ data: { session: null, user: null }, error: null }),
    resetPasswordForEmail: vi.fn().mockResolvedValue({ data: {}, error: null }),
    updateUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    ...overrides,
  }
  return { client: { auth } as unknown as SupabaseClient, auth }
}

async function renderAuthPage(client: SupabaseClient, language?: 'id' | 'en') {
  const onLanguageChange = vi.fn()
  const view = render(
    <AuthProvider client={client}>
      <AuthPage initialLanguage={language} onLanguageChange={onLanguageChange} />
    </AuthProvider>,
  )
  await act(async () => { await Promise.resolve() })
  return { ...view, onLanguageChange }
}

describe('AuthPage', () => {
  it('defaults to Indonesian and renders labeled email/password sign-in fields', async () => {
    const { client } = makeClient()
    await renderAuthPage(client)

    expect(screen.getByRole('heading', { name: 'Selamat datang kembali' })).toBeTruthy()
    expect(screen.getByLabelText('Email')).toBeTruthy()
    expect(screen.getByLabelText('Kata sandi')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Masuk' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'English' }).getAttribute('aria-pressed')).toBe('false')
  })

  it('switches to English and notifies the parent about the language preference', async () => {
    const { client } = makeClient()
    const { onLanguageChange } = await renderAuthPage(client)

    fireEvent.click(screen.getByRole('button', { name: 'English' }))

    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeTruthy()
    expect(screen.getByLabelText('Email address')).toBeTruthy()
    expect(onLanguageChange).toHaveBeenCalledWith('en')
  })

  it('shows required-field feedback when submitting an empty sign-in form', async () => {
    const { client } = makeClient()
    await renderAuthPage(client)

    fireEvent.submit(screen.getByRole('form', { name: 'Masuk' }))

    expect(screen.getByText('Masukkan alamat email.')).toBeTruthy()
    expect(screen.getByLabelText('Email').getAttribute('aria-invalid')).toBe('true')
  })

  it('validates signup password length and matching confirmation before calling Supabase', async () => {
    const { client, auth } = makeClient()
    await renderAuthPage(client)
    fireEvent.click(screen.getByRole('button', { name: 'Buat akun' }))

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'student@example.com' } })
    fireEvent.change(screen.getByLabelText('Kata sandi'), { target: { value: 'short' } })
    fireEvent.change(screen.getByLabelText('Konfirmasi kata sandi'), { target: { value: 'different' } })
    fireEvent.submit(screen.getByRole('form', { name: 'Buat akun' }))

    expect(screen.getByText('Gunakan kata sandi minimal 8 karakter.', { selector: 'p.auth-field-error' })).toBeTruthy()
    expect(auth.signUp).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Kata sandi'), { target: { value: 'correct horse' } })
    fireEvent.submit(screen.getByRole('form', { name: 'Buat akun' }))
    expect(screen.getByText('Kata sandi tidak cocok.', { selector: 'p.auth-field-error' })).toBeTruthy()
    expect(auth.signUp).not.toHaveBeenCalled()
  })

  it('asks the student to check email after a successful signup', async () => {
    const { client, auth } = makeClient()
    await renderAuthPage(client)
    fireEvent.click(screen.getByRole('button', { name: 'Buat akun' }))
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'student@example.com' } })
    fireEvent.change(screen.getByLabelText('Kata sandi'), { target: { value: 'correct horse' } })
    fireEvent.change(screen.getByLabelText('Konfirmasi kata sandi'), { target: { value: 'correct horse' } })
    fireEvent.submit(screen.getByRole('form', { name: 'Buat akun' }))

    await waitFor(() => expect(auth.signUp).toHaveBeenCalled())
    expect(await screen.findByRole('heading', { name: 'Periksa emailmu' })).toBeTruthy()
    expect(screen.getByText('student@example.com')).toBeTruthy()
  })

  it('sends a recovery email and shows a completion state', async () => {
    const { client, auth } = makeClient()
    await renderAuthPage(client)
    fireEvent.click(screen.getByRole('button', { name: 'Lupa kata sandi?' }))
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'student@example.com' } })
    fireEvent.submit(screen.getByRole('form', { name: 'Reset kata sandi' }))

    await waitFor(() => expect(auth.resetPasswordForEmail).toHaveBeenCalled())
    expect(screen.getByRole('status').textContent).toContain('tautan pemulihan')
  })

  it('keeps the password-updated confirmation until the student exits recovery', async () => {
    const { client, auth } = makeClient({}, true)
    await renderAuthPage(client)

    const newPassword = await screen.findByLabelText('Kata sandi baru')
    fireEvent.change(newPassword, { target: { value: 'correct horse' } })
    fireEvent.change(screen.getByLabelText('Konfirmasi kata sandi baru'), { target: { value: 'correct horse' } })
    fireEvent.submit(screen.getByRole('form', { name: 'Simpan kata sandi baru' }))

    await waitFor(() => expect(auth.updateUser).toHaveBeenCalledWith({ password: 'correct horse' }))
    expect(screen.getByRole('heading', { name: 'Kata sandi diperbarui' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }))

    await waitFor(() => expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' }))
    expect(screen.getByRole('heading', { name: 'Selamat datang kembali' })).toBeTruthy()
  })

  it('renders accessible localized feedback for Supabase login errors', async () => {
    const { client } = makeClient({
      signInWithPassword: vi.fn().mockResolvedValue({
        data: { session: null, user: null },
        error: { message: 'Invalid login credentials', code: 'invalid_credentials' },
      }),
    })
    await renderAuthPage(client)
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'student@example.com' } })
    fireEvent.change(screen.getByLabelText('Kata sandi'), { target: { value: 'wrong password' } })
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }))

    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Email atau kata sandi belum sesuai'))
    const alert = screen.getByRole('alert')
    expect(alert.textContent).not.toContain('Invalid login credentials')
  })

  it('renders the account confirmation state in English', async () => {
    const { client, auth } = makeClient()
    await renderAuthPage(client, 'en')
    fireEvent.click(screen.getByRole('button', { name: 'Create an account' }))
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'student@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'correct horse' } })
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'correct horse' } })

    await act(async () => {
      fireEvent.submit(screen.getByRole('form', { name: 'Create an account' }))
    })

    await waitFor(() => expect(auth.signUp).toHaveBeenCalled())
    expect(screen.getByRole('heading', { name: 'Check your email' })).toBeTruthy()
  })
})
