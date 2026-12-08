import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { AuthProvider, useAuth } from './AuthContext'

afterEach(() => cleanup())

function makeSession(confirmed = true): Session {
  const payload = btoa(JSON.stringify({ sub: 'user-1', session_id: 'session-1' }))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
  return {
    access_token: `header.${payload}.signature`,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: 1_900_000_000,
    refresh_token: 'refresh-token',
    user: {
      id: 'user-1',
      app_metadata: { provider: 'email', providers: ['email'] },
      user_metadata: {},
      aud: 'authenticated',
      created_at: '2026-12-01T00:00:00.000Z',
      email: 'student@example.com',
      email_confirmed_at: confirmed ? '2026-12-01T00:00:00.000Z' : undefined,
    },
  } as Session
}

function makeClient(overrides: Record<string, unknown> = {}) {
  let authListener: ((event: string, session: Session | null) => void) | undefined
  const subscription = { unsubscribe: vi.fn() }
  const auth = {
    getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
    onAuthStateChange: vi.fn((listener: typeof authListener) => {
      authListener = listener
      return { data: { subscription } }
    }),
    signInWithPassword: vi.fn().mockResolvedValue({ data: { session: makeSession(), user: makeSession().user }, error: null }),
    signUp: vi.fn().mockResolvedValue({ data: { session: null, user: null }, error: null }),
    resetPasswordForEmail: vi.fn().mockResolvedValue({ data: {}, error: null }),
    updateUser: vi.fn().mockResolvedValue({ data: { user: makeSession().user }, error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    ...overrides,
  }
  return {
    client: { auth } as unknown as SupabaseClient,
    auth,
    subscription,
    emitAuthEvent(event: string, session: Session | null) {
      authListener?.(event, session)
    },
  }
}

function AuthProbe() {
  const auth = useAuth()
  const [error, setError] = useState('')
  const run = (action: Promise<unknown>) => {
    void action.then(() => setError('')).catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : String(cause))
    })
  }

  return (
    <div>
      <output data-testid="status">{auth.status}</output>
      <output data-testid="session-id">{auth.sessionId ?? ''}</output>
      <output data-testid="recovery">{String(auth.recoveryPending)}</output>
      <output data-testid="email">{auth.session?.user.email ?? ''}</output>
      <output data-testid="error">{error}</output>
      <button onClick={() => run(auth.signIn('student@example.com', 'correct horse'))}>sign in</button>
      <button onClick={() => run(auth.signUp('student@example.com', 'correct horse'))}>sign up</button>
      <button onClick={() => run(auth.sendPasswordReset('student@example.com'))}>send reset</button>
      <button onClick={() => run(auth.updatePassword('new password'))}>update password</button>
      <button onClick={() => run(auth.signOut())}>sign out</button>
    </div>
  )
}

function renderAuth(client: SupabaseClient | null) {
  return render(
    <AuthProvider client={client}>
      <AuthProbe />
    </AuthProvider>,
  )
}

describe('AuthProvider', () => {
  it('shows an unconfigured state when no Supabase client is available', () => {
    renderAuth(null)
    expect(screen.getByTestId('status').textContent).toBe('unconfigured')
  })

  it('stays in loading until the saved auth session has been checked', async () => {
    let resolveSession!: (result: { data: { session: null }; error: null }) => void
    const pendingSession = new Promise<{ data: { session: null }; error: null }>((resolve) => {
      resolveSession = resolve
    })
    const { client } = makeClient({
      getSession: vi.fn(() => pendingSession),
    })
    renderAuth(client)

    expect(screen.getByTestId('status').textContent).toBe('loading')
    await act(async () => {
      resolveSession({ data: { session: null }, error: null })
    })
    expect(screen.getByTestId('status').textContent).toBe('signed-out')
  })

  it('restores a verified session and exposes its decoded session ID', async () => {
    const session = makeSession()
    const { client, auth } = makeClient({
      getSession: vi.fn().mockResolvedValue({ data: { session }, error: null }),
    })

    renderAuth(client)

    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('signed-in'))
    expect(screen.getByTestId('session-id').textContent).toBe('session-1')
    expect(screen.getByTestId('email').textContent).toBe('student@example.com')
    expect(auth.onAuthStateChange).toHaveBeenCalledTimes(1)
  })

  it('does not restore an unverified session as signed in', async () => {
    const { client } = makeClient({
      getSession: vi.fn().mockResolvedValue({ data: { session: makeSession(false) }, error: null }),
    })

    renderAuth(client)

    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('signed-out'))
  })

  it('finishes auth restoration as signed out when there is no session', async () => {
    const { client } = makeClient()
    renderAuth(client)

    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('signed-out'))
  })

  it('starts signup and leaves the user signed out while email confirmation is pending', async () => {
    const { client, auth } = makeClient()
    renderAuth(client)

    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('signed-out'))
    fireEvent.click(screen.getByRole('button', { name: 'sign up' }))

    await waitFor(() => expect(auth.signUp).toHaveBeenCalled())
    expect(auth.signUp).toHaveBeenCalledWith(expect.objectContaining({
      email: 'student@example.com',
      password: 'correct horse',
    }))
    expect(screen.getByTestId('status').textContent).toBe('signed-out')
  })

  it('returns login errors to the caller without hiding or replacing them', async () => {
    const authError = new Error('Invalid login credentials')
    const { client, auth } = makeClient({
      signInWithPassword: vi.fn().mockResolvedValue({ data: { session: null, user: null }, error: authError }),
    })
    renderAuth(client)
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('signed-out'))

    fireEvent.click(screen.getByRole('button', { name: 'sign in' }))

    await waitFor(() => expect(screen.getByTestId('error').textContent).toBe(authError.message))
    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'student@example.com',
      password: 'correct horse',
    })
  })

  it('sends a password recovery email to the current app origin', async () => {
    const { client, auth } = makeClient()
    renderAuth(client)
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('signed-out'))

    fireEvent.click(screen.getByRole('button', { name: 'send reset' }))

    await waitFor(() => expect(auth.resetPasswordForEmail).toHaveBeenCalled())
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith(
      'student@example.com',
      { redirectTo: window.location.origin },
    )
  })

  it('keeps the recovery flow active until the user exits after updating the password', async () => {
    const { client, auth, emitAuthEvent } = makeClient()
    renderAuth(client)
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('signed-out'))

    act(() => emitAuthEvent('PASSWORD_RECOVERY', makeSession()))
    expect(screen.getByTestId('recovery').textContent).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'update password' }))

    await waitFor(() => expect(auth.updateUser).toHaveBeenCalledWith({ password: 'new password' }))
    expect(screen.getByTestId('recovery').textContent).toBe('true')
  })

  it('signs out only the current device', async () => {
    const { client, auth } = makeClient({
      getSession: vi.fn().mockResolvedValue({ data: { session: makeSession() }, error: null }),
    })
    renderAuth(client)
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('signed-in'))

    fireEvent.click(screen.getByRole('button', { name: 'sign out' }))

    await waitFor(() => expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' }))
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('signed-out'))
  })

  it('unsubscribes from Supabase auth events when unmounted', async () => {
    const { client, subscription } = makeClient()
    const view = renderAuth(client)
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('signed-out'))

    view.unmount()

    expect(subscription.unsubscribe).toHaveBeenCalledTimes(1)
  })
})
