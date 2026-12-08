import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAccountDevices } from './useAccountDevices'

function clientWithDevices() {
  const rows = [{ session_id: 'session-1', device_label: 'Chrome on Windows', last_seen_at: '2026-12-07T12:00:00.000Z', revoked_at: null }]
  const query = {
    select: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    order: vi.fn().mockResolvedValue({ data: rows, error: null }),
  }
  const channel = { on: vi.fn().mockReturnThis(), subscribe: vi.fn().mockReturnThis() }
  const client = {
    from: vi.fn(() => query),
    rpc: vi.fn().mockResolvedValue({ data: true, error: null }),
    channel: vi.fn(() => channel),
    removeChannel: vi.fn().mockResolvedValue('ok'),
  } as unknown as SupabaseClient
  return { client, query, channel }
}

describe('useAccountDevices', () => {
  it('loads the current account devices and removes its subscription on unmount', async () => {
    const { client, channel } = clientWithDevices()
    const { result, unmount } = renderHook(() => useAccountDevices(client, 'user-1', 'session-1'))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.devices.map((device) => device.sessionId)).toEqual(['session-1'])
    expect(channel.on).toHaveBeenCalledWith('postgres_changes', expect.objectContaining({
      table: 'timo_device_sessions',
      filter: 'user_id=eq.user-1',
    }), expect.any(Function))
    unmount()
    expect(client.removeChannel).toHaveBeenCalledWith(channel)
  })

  it('exposes a recoverable error without inventing a successful empty result', async () => {
    const { client, query } = clientWithDevices()
    query.order.mockResolvedValueOnce({ data: null, error: { message: 'Network error' } } as never)
    const { result } = renderHook(() => useAccountDevices(client, 'user-1', 'session-1'))
    await waitFor(() => expect(result.current.status).toBe('error'))
    await act(async () => { await result.current.refresh() })
    expect(result.current.status).toBe('ready')
    expect(result.current.devices).toHaveLength(1)
  })

  it('does not create a heartbeat-refresh feedback loop for ordinary last-seen updates', async () => {
    const { client, channel, query } = clientWithDevices()
    const { result } = renderHook(() => useAccountDevices(client, 'user-1', 'session-1'))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    const receive = channel.on.mock.calls[0][2] as (payload: unknown) => void
    await act(async () => {
      receive({ eventType: 'UPDATE', new: { session_id: 'session-1', revoked_at: null } })
    })
    expect(query.order).toHaveBeenCalledTimes(1)
  })
})
