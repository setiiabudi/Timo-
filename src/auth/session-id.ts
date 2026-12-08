/**
 * Decodes the session_id claim only for filtering this device's Realtime
 * events. This is not signature verification and must never authorize a call.
 */
export function getSessionId(accessToken: string | null | undefined): string | null {
  if (!accessToken) return null
  const segments = accessToken.split('.')
  if (segments.length !== 3 || !segments[1]) return null

  try {
    const base64 = segments[1].replace(/-/g, '+').replace(/_/g, '/')
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(base64) || base64.length % 4 === 1) return null
    const padded = base64 + '='.repeat((4 - base64.length % 4) % 4)
    const binary = globalThis.atob(padded)
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
    const claims: unknown = JSON.parse(new TextDecoder().decode(bytes))
    if (typeof claims !== 'object' || claims === null || Array.isArray(claims)) return null

    const sessionId = (claims as Record<string, unknown>).session_id
    return typeof sessionId === 'string' && sessionId.trim() ? sessionId : null
  } catch {
    return null
  }
}
