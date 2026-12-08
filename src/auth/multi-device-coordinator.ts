import type { SupabaseClient } from '@supabase/supabase-js'

export interface MultiDeviceNotice {
  sessionId: string
  revision: number
}

interface RemoteChangeCallbacks {
  getRevision: () => number
  hasPendingEdits: () => boolean
  onRemoteRevision: (change: MultiDeviceNotice & { isReset: boolean }) => void
  onConflict: (notice: MultiDeviceNotice) => void
}

export function subscribeToRemoteChanges(
  client: SupabaseClient,
  userId: string,
  sessionId: string,
  callbacks: RemoteChangeCallbacks,
): () => void {
  let active = true
  const seenRevisions = new Set<number>()
  const channel = client.channel(`timo-changes:${userId}:${sessionId}`)
    .on('postgres_changes', {
      event: 'INSERT',
      schema: 'public',
      table: 'timo_changes',
      filter: `user_id=eq.${userId}`,
    }, (payload: unknown) => {
      if (!active || typeof payload !== 'object' || payload === null) return
      const row: unknown = (payload as { new?: unknown }).new
      if (typeof row !== 'object' || row === null || Array.isArray(row)) return
      const change = row as Record<string, unknown>
      if (
        change.user_id !== userId
        || typeof change.session_id !== 'string'
        || !change.session_id.trim()
        || typeof change.revision !== 'number'
        || !Number.isSafeInteger(change.revision)
        || !Array.isArray(change.patches)
        || typeof change.is_reset !== 'boolean'
        || (change.session_id === sessionId && !change.is_reset)
      ) return

      const canonicalRevision = callbacks.getRevision()
      if (change.revision <= canonicalRevision) return
      for (const revision of seenRevisions) {
        if (revision <= canonicalRevision) seenRevisions.delete(revision)
      }
      if (seenRevisions.has(change.revision)) return
      seenRevisions.add(change.revision)
      // Bound memory without treating the highest arrival as authoritative:
      // revision 5 must not suppress an unseen revision 4 while a fetch runs.
      if (seenRevisions.size > 512) {
        seenRevisions.delete(seenRevisions.values().next().value!)
      }

      const notice = { sessionId: change.session_id, revision: change.revision }
      if (!change.is_reset && callbacks.hasPendingEdits()) callbacks.onConflict(notice)
      // RLS is the authorization boundary. These validated events are only
      // hints: the consumer must fetch/validate the canonical server snapshot,
      // never apply arbitrary Realtime patches or infer cloud-save success.
      if (active) callbacks.onRemoteRevision({ ...notice, isReset: change.is_reset })
    })
    .subscribe()

  return () => {
    if (!active) return
    active = false
    seenRevisions.clear()
    void client.removeChannel(channel)
  }
}
