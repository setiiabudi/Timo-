import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  getDeviceLabel,
  heartbeatDevice,
  listDevices,
  registerCurrentDevice,
  revokeDevice,
  startDeviceHeartbeat,
  subscribeToDeviceRevocation,
} from './device-sessions'

afterEach(() => vi.useRealTimers())

describe('current device registration', () => {
  it('labels the browser and operating system without collecting location', () => {
    expect(getDeviceLabel('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36'))
      .toBe('Chrome on Windows')
    expect(getDeviceLabel('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15'))
      .toBe('Safari on macOS')
    expect(getDeviceLabel('')).toBe('Web browser')
  })

  it('registers the JWT session without sending a user or session ID', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { session_id: 'current-session' }, error: null })
    const client = { rpc } as unknown as SupabaseClient

    await registerCurrentDevice(client, 'Mozilla/5.0 (X11; Linux x86_64) Firefox/130.0')

    expect(rpc).toHaveBeenCalledWith('register_timo_device', { p_device_label: 'Firefox on Linux' })
    expect(rpc.mock.calls[0][1]).not.toHaveProperty('p_user_id')
    expect(rpc.mock.calls[0][1]).not.toHaveProperty('p_session_id')
  })

  it('stops startup when Supabase refuses to register the device', async () => {
    const error = new Error('device session has been revoked')
    const rpc = vi.fn().mockResolvedValue({ data: null, error })
    const client = { rpc } as unknown as SupabaseClient

    await expect(registerCurrentDevice(client, '')).rejects.toBe(error)
  })
})

describe('device session service', () => {
  it('heartbeats only the current JWT session without owner or session parameters', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null })

    await heartbeatDevice({ rpc } as unknown as SupabaseClient)

    expect(rpc).toHaveBeenCalledWith('heartbeat_timo_device')
  })

  it('queries the RLS-protected device list without accepting a caller-selected owner', async () => {
    const rows = [{
      session_id: 'other-session',
      device_label: 'Firefox on Linux',
      last_seen_at: '2026-12-07T12:00:00.000Z',
      revoked_at: null,
    }]
    const query = {
      select: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: rows, error: null }),
    }
    const from = vi.fn(() => query)

    const devices = await listDevices({ from } as unknown as SupabaseClient)

    expect(from).toHaveBeenCalledWith('timo_device_sessions')
    expect(query.select).toHaveBeenCalledWith('session_id,device_label,last_seen_at,revoked_at')
    expect(query.is).toHaveBeenCalledWith('revoked_at', null)
    expect(query.order).toHaveBeenCalledWith('last_seen_at', { ascending: false })
    expect(devices).toEqual([{
      sessionId: 'other-session',
      label: 'Firefox on Linux',
      lastSeenAt: '2026-12-07T12:00:00.000Z',
      revokedAt: null,
    }])
  })

  it('revokes just the selected session through the owner-scoped RPC, not global sign-out', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null })
    const signOut = vi.fn()

    expect(await revokeDevice({ rpc, auth: { signOut } } as unknown as SupabaseClient, 'selected-session')).toBe(true)

    expect(rpc).toHaveBeenCalledExactlyOnceWith('revoke_timo_device', { p_session_id: 'selected-session' })
    expect(signOut).not.toHaveBeenCalled()
  })

  it('does not report success when the server refuses revocation', async () => {
    const error = { code: '42501', message: 'active device session required' }
    const rpc = vi.fn().mockResolvedValue({ data: null, error })

    await expect(revokeDevice({ rpc } as unknown as SupabaseClient, 'selected-session')).rejects.toBe(error)
  })

  it('reports false if the selected device is already revoked or does not belong to this account', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: false, error: null })
    expect(await revokeDevice({ rpc } as unknown as SupabaseClient, 'selected-session')).toBe(false)
  })
})

describe('device heartbeat lifecycle', () => {
  it('sends a heartbeat every 30 seconds and stops the timer and resume listeners on cleanup', async () => {
    vi.useFakeTimers()
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null })
    const onRevoked = vi.fn()
    const stop = startDeviceHeartbeat({ rpc } as unknown as SupabaseClient, { onRevoked })

    await vi.advanceTimersByTimeAsync(29_999)
    expect(rpc).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(rpc).toHaveBeenCalledExactlyOnceWith('heartbeat_timo_device')
    await vi.advanceTimersByTimeAsync(30_000)
    expect(rpc).toHaveBeenCalledTimes(2)

    stop()
    stop()
    window.dispatchEvent(new Event('online'))
    window.dispatchEvent(new Event('focus'))
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(60_000)
    expect(rpc).toHaveBeenCalledTimes(2)
    expect(onRevoked).not.toHaveBeenCalled()
  })

  it('refreshes a suspended device immediately when the browser returns online', async () => {
    vi.useFakeTimers()
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null })
    const stop = startDeviceHeartbeat({ rpc } as unknown as SupabaseClient, { onRevoked: vi.fn() })

    window.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(0)

    expect(rpc).toHaveBeenCalledExactlyOnceWith('heartbeat_timo_device')
    stop()
  })

  it('does not overlap heartbeats when a request is still pending', async () => {
    vi.useFakeTimers()
    const rpc = vi.fn().mockReturnValue(new Promise(() => undefined))
    const stop = startDeviceHeartbeat({ rpc } as unknown as SupabaseClient, { onRevoked: vi.fn() })

    await vi.advanceTimersByTimeAsync(90_000)
    window.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(0)

    expect(rpc).toHaveBeenCalledTimes(1)
    stop()
  })

  it('stops and emits revocation once when the server denies the current device session', async () => {
    vi.useFakeTimers()
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: { code: '42501', message: 'device session is not registered or has been revoked' },
    })
    const onRevoked = vi.fn()
    const stop = startDeviceHeartbeat({ rpc } as unknown as SupabaseClient, { onRevoked })

    await vi.advanceTimersByTimeAsync(90_000)

    expect(onRevoked).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledTimes(1)
    stop()
  })

  it('keeps a session during transient network errors and retries on the next heartbeat', async () => {
    vi.useFakeTimers()
    const error = new TypeError('Failed to fetch')
    const rpc = vi.fn().mockRejectedValueOnce(error).mockResolvedValue({ data: true, error: null })
    const onRevoked = vi.fn()
    const onError = vi.fn()
    const onHealthy = vi.fn()
    const stop = startDeviceHeartbeat({ rpc } as unknown as SupabaseClient, { onRevoked, onError, onHealthy })

    await vi.advanceTimersByTimeAsync(60_000)

    expect(rpc).toHaveBeenCalledTimes(2)
    expect(onError).toHaveBeenCalledWith(error)
    expect(onHealthy).toHaveBeenCalledTimes(1)
    expect(onRevoked).not.toHaveBeenCalled()
    stop()
  })
})

describe('targeted revocation subscription', () => {
  it('ignores other owners/sessions and ordinary heartbeats, then unsubscribes after this session is revoked', () => {
    const channel = { on: vi.fn().mockReturnThis(), subscribe: vi.fn().mockReturnThis() }
    const removeChannel = vi.fn().mockResolvedValue('ok')
    const client = { channel: vi.fn(() => channel), removeChannel } as unknown as SupabaseClient
    const onRevoked = vi.fn()
    const stop = subscribeToDeviceRevocation(client, 'user-1', 'session-1', onRevoked)

    expect(channel.on).toHaveBeenCalledWith('postgres_changes', {
      event: 'UPDATE',
      schema: 'public',
      table: 'timo_device_sessions',
      filter: 'session_id=eq.session-1',
    }, expect.any(Function))
    const receive = channel.on.mock.calls[0][2] as (payload: unknown) => void
    const row = { user_id: 'user-1', session_id: 'session-1', revoked_at: '2026-12-07T12:00:00.000Z' }
    receive({ new: { ...row, user_id: 'user-2' } })
    receive({ new: { ...row, session_id: 'session-2' } })
    receive({ new: { ...row, revoked_at: null } })
    expect(onRevoked).not.toHaveBeenCalled()

    receive({ new: row })
    receive({ new: row })
    expect(onRevoked).toHaveBeenCalledTimes(1)
    expect(removeChannel).toHaveBeenCalledExactlyOnceWith(channel)
    stop()
    expect(removeChannel).toHaveBeenCalledTimes(1)
  })

  it('ignores a queued revocation event after unmount cleanup', () => {
    const channel = { on: vi.fn().mockReturnThis(), subscribe: vi.fn().mockReturnThis() }
    const removeChannel = vi.fn().mockResolvedValue('ok')
    const client = { channel: vi.fn(() => channel), removeChannel } as unknown as SupabaseClient
    const onRevoked = vi.fn()
    const stop = subscribeToDeviceRevocation(client, 'user-1', 'session-1', onRevoked)
    const receive = channel.on.mock.calls[0][2] as (payload: unknown) => void

    stop()
    receive({ new: { user_id: 'user-1', session_id: 'session-1', revoked_at: '2026-12-07T12:00:00.000Z' } })

    expect(onRevoked).not.toHaveBeenCalled()
    expect(removeChannel).toHaveBeenCalledExactlyOnceWith(channel)
  })
})
