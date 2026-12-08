import { useCallback, useEffect, useRef, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { heartbeatDevice, listDevices, type DeviceSession } from './device-sessions'

export function useAccountDevices(client: SupabaseClient | null, userId: string, sessionId: string) {
  const [devices, setDevices] = useState<DeviceSession[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const generation = useRef(0)
  const refresh = useCallback(async () => {
    const version = generation.current
    if (!client) return
    setStatus('loading')
    try {
      await heartbeatDevice(client)
      const next = await listDevices(client)
      if (generation.current !== version) return
      setDevices(next)
      setStatus('ready')
    } catch {
      if (generation.current === version) setStatus('error')
    }
  }, [client])

  useEffect(() => {
    generation.current += 1
    setDevices([])
    void refresh()
    const channel = client?.channel(`timo-device-list:${sessionId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'timo_device_sessions',
        filter: `user_id=eq.${userId}`,
      }, ({ eventType, new: row }) => {
        // Heartbeat updates must not trigger another heartbeat through refresh.
        if (eventType !== 'UPDATE' || row.revoked_at) void refresh()
      })
      .subscribe()
    return () => {
      generation.current += 1
      if (channel) void client?.removeChannel(channel)
    }
  }, [client, userId, sessionId, refresh])

  return { devices, status, refresh }
}
