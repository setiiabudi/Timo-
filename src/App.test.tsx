import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from './auth/AuthContext'
import App from './App'
import { createEmptyData } from './data/seed'

vi.mock('./components/AppShell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <div data-testid="app-shell"><main id="main" tabIndex={-1}>{children}</main></div>,
}))
vi.mock('./pages/DashboardPage', () => ({
  DashboardPage: () => <p>Planner content</p>,
}))
vi.mock('./pages/SettingsPage', () => ({
  SettingsPage: ({ authEmail, onClearWorkspace, onRevokeDevice, onSignOut }: {
    authEmail: string
    onClearWorkspace: () => Promise<void>
    onRevokeDevice: (id: string) => Promise<void>
    onSignOut: () => Promise<void>
  }) => <div>
    <p>Account email: {authEmail}</p>
    <button onClick={() => { void onClearWorkspace() }}>Clear cloud workspace</button>
    <button onClick={() => { void onRevokeDevice('chosen-session') }}>Revoke chosen device</button>
    <button onClick={() => { void onSignOut() }}>Sign out locally</button>
  </div>,
}))

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => { resolve = done })
  return { promise, resolve }
}

function makeClient(rpc: SupabaseClient['rpc']) {
  const session = {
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
  const auth = {
    getSession: vi.fn().mockResolvedValue({ data: { session }, error: null }),
    onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    updateUser: vi.fn(),
    signOut: vi.fn().mockResolvedValue({ error: null }),
  }
  const channel = { on: vi.fn().mockReturnThis(), subscribe: vi.fn().mockReturnThis() }
  return { auth, rpc, channel: vi.fn(() => channel), removeChannel: vi.fn() } as unknown as SupabaseClient
}

describe('App auth integration', () => {
  beforeEach(() => {
    localStorage.clear()
    window.location.hash = '#home'
  })
  it('keeps the planner unmounted until the registered account workspace loads and never reads legacy storage', async () => {
    const pendingWorkspace = deferred<{ data: unknown; error: null }>()
    const rpc = vi.fn((name: string) => name === 'register_timo_device'
      ? Promise.resolve({ data: { session_id: 'session-1' }, error: null })
      : pendingWorkspace.promise)
    const client = makeClient(rpc as unknown as SupabaseClient['rpc'])
    const legacyGet = vi.spyOn(Storage.prototype, 'getItem')
    const legacySet = vi.spyOn(Storage.prototype, 'setItem')

    render(
      <AuthProvider client={client}>
        <App />
      </AuthProvider>,
    )

    expect(screen.queryByTestId('app-shell')).toBeNull()
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('register_timo_device', expect.any(Object)))
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('get_or_create_timo_workspace', { p_language: 'id' }))
    expect(screen.queryByTestId('app-shell')).toBeNull()

    await act(async () => {
      pendingWorkspace.resolve({
        data: { data: createEmptyData('id'), revision: 0, reset_revision: 0 },
        error: null,
      })
    })

    expect(await screen.findByTestId('app-shell')).toBeTruthy()
    expect(screen.getByText('Planner content')).toBeTruthy()
    expect(document.activeElement?.id).toBe('main')
    expect(legacyGet).not.toHaveBeenCalledWith('timo-data-v1')
    expect(legacySet).not.toHaveBeenCalledWith('timo-data-v1', expect.anything())
    legacyGet.mockRestore()
    legacySet.mockRestore()
  })

  it('connects Settings to Auth email, targeted revocation, cloud clear, and local sign-out', async () => {
    window.location.hash = '#settings'
    const rpc = vi.fn(async (name: string) => ({
      data: name === 'get_or_create_timo_workspace'
        ? { data: createEmptyData('id'), revision: 0, reset_revision: 0 }
        : name === 'clear_timo_workspace'
          ? { data: createEmptyData('id'), revision: 1, reset_revision: 1 }
          : true,
      error: null,
    }))
    const client = makeClient(rpc as unknown as SupabaseClient['rpc'])
    render(<AuthProvider client={client}><App /></AuthProvider>)
    expect(await screen.findByText('Account email: student@example.com')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Revoke chosen device' }))
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('revoke_timo_device', { p_session_id: 'chosen-session' }))
    expect(client.auth.signOut).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Clear cloud workspace' }))
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('clear_timo_workspace', { p_language: 'id' }))
    expect(client.auth.signOut).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Sign out locally' }))
    await waitFor(() => expect(client.auth.signOut).toHaveBeenCalledWith({ scope: 'local' }))
    expect(await screen.findByRole('heading', { name: 'Selamat datang kembali' })).toBeTruthy()
  })
})
