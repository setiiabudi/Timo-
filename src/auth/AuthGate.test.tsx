import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AuthProvider } from './AuthContext'
import { AuthGate } from './AuthGate'
import { createEmptyData } from '../data/seed'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => { resolve = done })
  return { promise, resolve }
}

function makeClient(session: Session | null, rpc: SupabaseClient['rpc'] = vi.fn(), emitRecovery = false) {
  const channel = { on: vi.fn().mockReturnThis(), subscribe: vi.fn().mockReturnThis() }
  const auth = {
    getSession: vi.fn().mockResolvedValue({ data: { session }, error: null }),
    onAuthStateChange: vi.fn((listener: (event: string, session: Session | null) => void) => {
      if (emitRecovery) queueMicrotask(() => listener('PASSWORD_RECOVERY', verifiedSession()))
      return { data: { subscription: { unsubscribe: vi.fn() } } }
    }),
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    updateUser: vi.fn(),
    signOut: vi.fn().mockResolvedValue({ error: null }),
  }
  return { auth, rpc, channel: vi.fn(() => channel), removeChannel: vi.fn() } as unknown as SupabaseClient
}

function verifiedSession(): Session {
  return {
    access_token: 'header.eyJzZXNzaW9uX2lkIjoic2Vzc2lvbi0xIn0.signature',
    refresh_token: 'refresh',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: 1_900_000_000,
    user: {
      id: 'user-1',
      app_metadata: {},
      user_metadata: {},
      aud: 'authenticated',
      created_at: '2026-12-07T00:00:00.000Z',
      email: 'student@example.com',
      email_confirmed_at: '2026-12-07T00:00:00.000Z',
    },
  } as Session
}

describe('AuthGate', () => {
  it('shows Supabase setup guidance and never mounts protected content when unconfigured', () => {
    render(
      <AuthProvider client={null}>
        <AuthGate>{() => <p>Protected planner</p>}</AuthGate>
      </AuthProvider>,
    )

    expect(screen.getByRole('heading', { name: 'Hubungkan Timo ke Supabase' })).toBeTruthy()
    expect(screen.queryByText('Protected planner')).toBeNull()
    expect(screen.getByText('Buat project Supabase.')).toBeTruthy()
  })

  it('shows the bilingual auth page to a signed-out user', async () => {
    const client = makeClient(null)
    render(
      <AuthProvider client={client}>
        <AuthGate>{() => <p>Protected planner</p>}</AuthGate>
      </AuthProvider>,
    )

    expect(await screen.findByRole('heading', { name: 'Selamat datang kembali' })).toBeTruthy()
    expect(screen.queryByText('Protected planner')).toBeNull()
  })

  it('moves focus to the workspace loading heading after a successful sign-in', async () => {
    const pendingWorkspace = deferred<{ data: unknown; error: null }>()
    const rpc = vi.fn((name: string, _args: Record<string, unknown>) => name === 'register_timo_device'
      ? Promise.resolve({ data: { session_id: 'session-1' }, error: null })
      : pendingWorkspace.promise)
    const client = makeClient(null, rpc as unknown as SupabaseClient['rpc'])
    const auth = client.auth as unknown as { signInWithPassword: ReturnType<typeof vi.fn> }
    auth.signInWithPassword.mockResolvedValue({ data: { session: verifiedSession(), user: verifiedSession().user }, error: null })

    render(
      <AuthProvider client={client}>
        <AuthGate>{() => <p>Protected planner</p>}</AuthGate>
      </AuthProvider>,
    )

    await screen.findByRole('heading', { name: 'Selamat datang kembali' })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'student@example.com' } })
    fireEvent.change(screen.getByLabelText('Kata sandi'), { target: { value: 'correct horse' } })
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }))

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Menyiapkan Timo' })).toBeTruthy())
    expect(document.activeElement?.id).toBe('auth-state-title')
    expect(screen.queryByText('Protected planner')).toBeNull()
  })

  it('keeps password recovery in the auth flow instead of registering/loading the planner', async () => {
    const rpc = vi.fn()
    const client = makeClient(null, rpc as unknown as SupabaseClient['rpc'], true)
    render(
      <AuthProvider client={client}>
        <AuthGate>{() => <p>Protected planner</p>}</AuthGate>
      </AuthProvider>,
    )

    expect(await screen.findByLabelText('Kata sandi baru')).toBeTruthy()
    expect(screen.getByLabelText('Konfirmasi kata sandi baru')).toBeTruthy()
    expect(screen.queryByText('Protected planner')).toBeNull()
    expect(rpc).not.toHaveBeenCalled()
  })

  it('does not mount protected content while the saved auth session is loading', () => {
    const pending = deferred<{ data: { session: Session | null }; error: null }>()
    const client = makeClient(null)
    const auth = client.auth as unknown as { getSession: ReturnType<typeof vi.fn> }
    auth.getSession.mockReturnValue(pending.promise)

    render(
      <AuthProvider client={client}>
        <AuthGate>{() => <p>Protected planner</p>}</AuthGate>
      </AuthProvider>,
    )

    expect(screen.getByRole('status').textContent).toContain('Memeriksa akunmu dengan aman.')
    expect(screen.queryByText('Protected planner')).toBeNull()
  })

  it('renders an empty Indonesian workspace only after registration and cloud loading', async () => {
    const pendingWorkspace = deferred<{ data: unknown; error: null }>()
    const calls: string[] = []
    const rpc = vi.fn((name: string, _args: Record<string, unknown>) => {
      calls.push(name)
      if (name === 'register_timo_device') return Promise.resolve({ data: { session_id: 'session-1' }, error: null })
      return pendingWorkspace.promise
    })
    const client = makeClient(verifiedSession(), rpc as unknown as SupabaseClient['rpc'])

    render(
      <AuthProvider client={client}>
        <AuthGate>
          {(workspace) => <p>Workspace: {workspace.data.tasks.length} tasks · {workspace.data.settings.language}</p>}
        </AuthGate>
      </AuthProvider>,
    )

    await waitFor(() => expect(calls).toEqual(['register_timo_device', 'get_or_create_timo_workspace']))
    expect(screen.queryByText(/Workspace:/)).toBeNull()

    await act(async () => {
      pendingWorkspace.resolve({
        data: {
          data: createEmptyData('id'),
          revision: 0,
          reset_revision: 0,
        },
        error: null,
      })
    })

    expect(await screen.findByText('Workspace: 0 tasks · id')).toBeTruthy()
    expect(rpc).toHaveBeenCalledWith('register_timo_device', expect.objectContaining({
      p_device_label: expect.any(String),
    }))
    expect(rpc.mock.calls[1][1]).toEqual({ p_language: 'id' })
  })

  it.each([false, true])('removes the planner and returns to login on revocation even if local sign-out fails: %s', async (signOutFails) => {
    const rpc = vi.fn(async (name: string) => ({
      data: name === 'get_or_create_timo_workspace'
        ? { data: createEmptyData('id'), revision: 0, reset_revision: 0 }
        : true,
      error: null,
    }))
    const client = makeClient(verifiedSession(), rpc as unknown as SupabaseClient['rpc'])
    const channels = new Map<string, { on: ReturnType<typeof vi.fn>; subscribe: ReturnType<typeof vi.fn> }>()
    const channelFactory = client.channel as unknown as ReturnType<typeof vi.fn>
    channelFactory.mockImplementation((name: string) => {
      const channel = { on: vi.fn().mockReturnThis(), subscribe: vi.fn().mockReturnThis() }
      channels.set(name, channel)
      return channel
    })
    const signOut = client.auth.signOut as unknown as ReturnType<typeof vi.fn>
    if (signOutFails) signOut.mockRejectedValue(new TypeError('Failed to fetch'))

    render(
      <AuthProvider client={client}>
        <AuthGate>{() => <p>Protected planner</p>}</AuthGate>
      </AuthProvider>,
    )

    expect(await screen.findByText('Protected planner')).toBeTruthy()
    const deviceChannel = channels.get('timo-device:session-1')
    expect(deviceChannel).toBeDefined()
    const receive = deviceChannel!.on.mock.calls[0][2] as (payload: unknown) => void
    await act(async () => {
      receive({ new: { user_id: 'user-1', session_id: 'session-1', revoked_at: '2026-12-07T12:00:00.000Z' } })
    })

    expect(screen.queryByText('Protected planner')).toBeNull()
    expect(await screen.findByRole('heading', { name: 'Selamat datang kembali' })).toBeTruthy()
    expect(signOut).toHaveBeenCalledExactlyOnceWith({ scope: 'local' })
    expect(client.removeChannel).toHaveBeenCalledWith(deviceChannel)
  })
})
