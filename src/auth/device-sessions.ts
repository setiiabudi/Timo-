import type { SupabaseClient } from '@supabase/supabase-js'

export interface DeviceSession {
  sessionId: string
  label: string
  lastSeenAt: string
  revokedAt: string | null
}

export function getDeviceLabel(userAgent: string): string {
  const browser = /Edg\//.test(userAgent)
    ? 'Edge'
    : /Firefox\//.test(userAgent)
      ? 'Firefox'
      : /OPR\//.test(userAgent)
        ? 'Opera'
        : /Chrome\//.test(userAgent)
          ? 'Chrome'
          : /Safari\//.test(userAgent)
            ? 'Safari'
            : ''
  const operatingSystem = /Windows NT/.test(userAgent)
    ? 'Windows'
    : /Android/.test(userAgent)
      ? 'Android'
      : /iPhone|iPad|iPod/.test(userAgent)
        ? 'iOS'
        : /Mac OS X|Macintosh/.test(userAgent)
          ? 'macOS'
          : /Linux/.test(userAgent)
            ? 'Linux'
            : ''

  if (browser && operatingSystem) return `${browser} on ${operatingSystem}`
  return browser || operatingSystem || 'Web browser'
}

export async function registerCurrentDevice(
  client: SupabaseClient,
  userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent,
): Promise<void> {
  const { error } = await client.rpc('register_timo_device', {
    p_device_label: getDeviceLabel(userAgent),
  })
  if (error) throw error
}

export async function heartbeatDevice(client: SupabaseClient): Promise<void> {
  const { data, error } = await client.rpc('heartbeat_timo_device')
  if (error) throw error
  if (data !== true) throw new Error('Supabase did not confirm the device heartbeat.')
}

export async function listDevices(client: SupabaseClient): Promise<DeviceSession[]> {
  // The table's SELECT policy scopes the result to auth.uid() and an active
  // session. No caller-selected owner is accepted by this service.
  const { data, error } = await client.from('timo_device_sessions')
    .select('session_id,device_label,last_seen_at,revoked_at')
    .is('revoked_at', null)
    .order('last_seen_at', { ascending: false })
  if (error) throw error
  if (!Array.isArray(data)) throw new Error('Supabase returned an invalid device list.')
  return data.map((row: Record<string, unknown>) => {
    if (
      typeof row.session_id !== 'string'
      || !row.session_id
      || typeof row.device_label !== 'string'
      || typeof row.last_seen_at !== 'string'
      || (row.revoked_at !== null && typeof row.revoked_at !== 'string')
    ) throw new Error('Supabase returned an invalid device session.')
    return {
      sessionId: row.session_id,
      label: row.device_label,
      lastSeenAt: row.last_seen_at,
      revokedAt: row.revoked_at,
    }
  })
}

export async function revokeDevice(client: SupabaseClient, sessionId: string): Promise<boolean> {
  if (!sessionId.trim()) throw new Error('A device session must be selected.')
  const { data, error } = await client.rpc('revoke_timo_device', { p_session_id: sessionId })
  if (error) throw error
  if (typeof data !== 'boolean') throw new Error('Supabase returned an invalid revocation result.')
  return data
}

export function isDeviceSessionDenied(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && 'code' in error
    && error.code === '42501'
}

interface HeartbeatCallbacks {
  onRevoked: () => void
  onError?: (error: unknown) => void
  onHealthy?: () => void
}

export function startDeviceHeartbeat(
  client: SupabaseClient,
  { onRevoked, onError, onHealthy }: HeartbeatCallbacks,
): () => void {
  let active = true
  let inFlight = false

  function stop() {
    if (!active) return
    active = false
    clearInterval(timer)
    window.removeEventListener('online', resume)
    window.removeEventListener('focus', resume)
    document.removeEventListener('visibilitychange', onVisibilityChange)
  }

  async function tick() {
    if (!active || inFlight) return
    inFlight = true
    try {
      await heartbeatDevice(client)
      if (active) onHealthy?.()
    } catch (error) {
      if (!active) return
      if (isDeviceSessionDenied(error)) {
        stop()
        onRevoked()
      } else onError?.(error)
    } finally {
      inFlight = false
    }
  }

  function resume() {
    void tick()
  }
  function onVisibilityChange() {
    if (document.visibilityState === 'visible') resume()
  }

  const timer = setInterval(resume, 30_000)
  window.addEventListener('online', resume)
  window.addEventListener('focus', resume)
  document.addEventListener('visibilitychange', onVisibilityChange)
  return stop
}

export function subscribeToDeviceRevocation(
  client: SupabaseClient,
  userId: string,
  sessionId: string,
  onRevoked: () => void,
): () => void {
  let active = true
  const channel = client.channel(`timo-device:${sessionId}`)
    .on('postgres_changes', {
      event: 'UPDATE',
      schema: 'public',
      table: 'timo_device_sessions',
      filter: `session_id=eq.${sessionId}`,
    }, ({ new: row }) => {
      if (
        !active
        || row.user_id !== userId
        || row.session_id !== sessionId
        || typeof row.revoked_at !== 'string'
        || !row.revoked_at
      ) return
      stop()
      onRevoked()
    })
    .subscribe()

  function stop() {
    if (!active) return
    active = false
    void client.removeChannel(channel)
  }
  return stop
}
