import { useCallback, useEffect, useRef, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'
import type { LanguagePreference, TimoData } from '../domain/types'
import {
  heartbeatDevice,
  isDeviceSessionDenied,
  registerCurrentDevice,
  startDeviceHeartbeat,
  subscribeToDeviceRevocation,
} from '../auth/device-sessions'
import {
  applyPatches,
  clearWorkspace as clearCloudWorkspace,
  loadCachedPatches,
  loadWorkspace,
  saveCachedPatches,
  type WorkspaceSnapshot,
} from './cloud-workspace'
import { subscribeToRemoteChanges, type MultiDeviceNotice } from '../auth/multi-device-coordinator'
import { applySyncPatches, diffTimoData, type SyncPatch } from './sync-patches'

export type WorkspaceLoadStatus = 'loading' | 'ready' | 'error' | 'revoked'
export type WorkspaceSyncStatus = 'idle' | 'syncing' | 'synced' | 'error'

export interface SyncedTimoData {
  status: WorkspaceLoadStatus
  data: TimoData | null
  revision: number
  resetRevision: number
  syncStatus: WorkspaceSyncStatus
  error: unknown | null
  setData: Dispatch<SetStateAction<TimoData>>
  saveData: (action: SetStateAction<TimoData>) => Promise<void>
  clearWorkspace: () => Promise<void>
  isClearing: boolean
  pendingCount: number
  cacheError: boolean
  remoteNotice: MultiDeviceNotice | null
  dismissRemoteNotice: () => void
  resetNotice: boolean
  dismissResetNotice: () => void
  retry: () => void
}

interface SyncOptions {
  onSessionRevoked?: () => void | Promise<void>
}

interface SyncRuntime {
  active: boolean
  client: SupabaseClient | null
  userId: string
  language: LanguagePreference
  data: TimoData | null
  serverData: TimoData | null
  revision: number
  journalRevision: number
  resetRevision: number
  queue: SyncPatch[]
  running: boolean
  flushPromise: Promise<void> | null
  isClearing: boolean
  cacheError: boolean
  notices: MultiDeviceNotice[]
  resetNotice: boolean
  status: WorkspaceLoadStatus
  syncStatus: WorkspaceSyncStatus
  error: unknown | null
  channel: RealtimeChannel | null
  setState: Dispatch<SetStateAction<SyncedTimoData>>
  setStateData: Dispatch<SetStateAction<TimoData>>
  saveData: SyncedTimoData['saveData']
  clearWorkspace: SyncedTimoData['clearWorkspace']
  dismissRemoteNotice: () => void
  dismissResetNotice: () => void
  retry: () => void
  stopMonitoring: () => void
  onSessionRevoked: () => void | Promise<void>
}

function endRevokedSession(runtime: SyncRuntime): void {
  if (!runtime.active) return
  runtime.data = null
  runtime.serverData = null
  runtime.queue = []
  runtime.notices = []
  runtime.resetNotice = false
  runtime.status = 'revoked'
  runtime.syncStatus = 'idle'
  runtime.error = null
  publish(runtime)
  runtime.active = false
  runtime.stopMonitoring()
  // The revoked state already blocks the planner even when local sign-out
  // cannot reach Supabase. A later reload is still denied by the session RPC.
  void (async () => { await runtime.onSessionRevoked() })().catch(() => undefined)
}

function publish(runtime: SyncRuntime): void {
  if (!runtime.active) return
  runtime.setState({
    status: runtime.status,
    data: runtime.data,
    revision: runtime.revision,
    resetRevision: runtime.resetRevision,
    syncStatus: runtime.syncStatus,
    error: runtime.error,
    setData: runtime.setStateData,
    saveData: runtime.saveData,
    clearWorkspace: runtime.clearWorkspace,
    pendingCount: runtime.queue.length,
    isClearing: runtime.isClearing,
    cacheError: runtime.cacheError,
    remoteNotice: runtime.notices[0] ?? null,
    dismissRemoteNotice: runtime.dismissRemoteNotice,
    resetNotice: runtime.resetNotice,
    dismissResetNotice: runtime.dismissResetNotice,
    retry: runtime.retry,
  })
}

function persistQueue(runtime: SyncRuntime): void {
  runtime.cacheError = !saveCachedPatches(runtime.userId, runtime.queue)
}

function acceptSnapshot(runtime: SyncRuntime, snapshot: WorkspaceSnapshot, remote = true): void {
  if (snapshot.revision < runtime.revision) return
  if (snapshot.resetRevision > runtime.resetRevision) {
    runtime.queue = runtime.queue.filter((patch) => patch.baseRevision >= snapshot.resetRevision)
    runtime.notices = []
    if (remote) runtime.resetNotice = true
    runtime.journalRevision = Math.max(runtime.journalRevision, snapshot.resetRevision)
  }
  runtime.revision = snapshot.revision
  runtime.resetRevision = snapshot.resetRevision
  runtime.serverData = snapshot.data
  runtime.data = applySyncPatches(snapshot.data, runtime.queue)
  persistQueue(runtime)
}

async function withSessionRecovery<T>(runtime: SyncRuntime, operation: () => Promise<T>): Promise<T> {
  try {
    return await operation()
  } catch (error) {
    if (!runtime.active || !runtime.client || !isDeviceSessionDenied(error)) throw error
    // Workspace access also expires after two minutes without a heartbeat.
    // Only the heartbeat RPC can distinguish that recoverable case from a
    // revoked/unregistered session. Retry the rejected operation once.
    try {
      await heartbeatDevice(runtime.client)
    } catch (heartbeatError) {
      if (isDeviceSessionDenied(heartbeatError)) endRevokedSession(runtime)
      throw heartbeatError
    }
    if (!runtime.active) throw error
    return operation()
  }
}

function flushQueue(runtime: SyncRuntime): Promise<void> {
  if (runtime.flushPromise) return runtime.flushPromise
  if (!runtime.active || !runtime.client || runtime.isClearing || runtime.status !== 'ready' || !runtime.queue.length) return Promise.resolve()
  runtime.flushPromise = drainQueue(runtime).finally(() => { runtime.flushPromise = null })
  return runtime.flushPromise
}

async function drainQueue(runtime: SyncRuntime): Promise<void> {
  if (!runtime.client) return
  runtime.running = true
  runtime.syncStatus = 'syncing'
  runtime.error = null
  publish(runtime)

  try {
    while (runtime.active && !runtime.isClearing && runtime.queue.length) {
      // Keep in-flight edits in the recovery cache until the server confirms.
      const batch = [...runtime.queue]
      try {
        const client = runtime.client
        const snapshot = await withSessionRecovery(runtime, () => applyPatches(client, runtime.revision, batch))
        if (!runtime.active) return
        const acknowledged = new Set(batch)
        runtime.queue = runtime.queue.filter((patch) => !acknowledged.has(patch))
        acceptSnapshot(runtime, snapshot)
        if (runtime.serverData) runtime.data = applySyncPatches(runtime.serverData, runtime.queue)
        persistQueue(runtime)
        runtime.syncStatus = runtime.queue.length ? 'syncing' : 'synced'
        runtime.error = null
        publish(runtime)
      } catch (error) {
        if (!runtime.active) return
        if (typeof error === 'object' && error !== null && 'code' in error && error.code === '40001') {
          await refreshFromServer(runtime)
          if (!runtime.active) return
        }
        const stillPending = batch.some((patch) => runtime.queue.includes(patch))
        if (!stillPending) {
          runtime.syncStatus = runtime.queue.length ? 'syncing' : 'synced'
          runtime.error = null
          publish(runtime)
          continue
        }
        persistQueue(runtime)
        runtime.syncStatus = 'error'
        runtime.error = error
        publish(runtime)
        break
      }
    }
  } finally {
    runtime.running = false
  }
}

async function refreshFromServer(runtime: SyncRuntime): Promise<void> {
  if (!runtime.active || !runtime.client) return
  try {
    const client = runtime.client
    const snapshot = await withSessionRecovery(runtime, () => loadWorkspace(client, runtime.language))
    if (!runtime.active || snapshot.revision < runtime.revision) return
    acceptSnapshot(runtime, snapshot)
    runtime.syncStatus = runtime.queue.length ? 'syncing' : 'synced'
    runtime.error = null
    publish(runtime)
    if (runtime.queue.length) void flushQueue(runtime)
  } catch (error) {
    if (!runtime.active) return
    runtime.syncStatus = 'error'
    runtime.error = error
    publish(runtime)
  }
}

export function useSyncedTimoData(
  client: SupabaseClient | null,
  userId: string | null,
  sessionId: string | null,
  language: LanguagePreference,
  options: SyncOptions = {},
): SyncedTimoData {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<SyncedTimoData>({
    status: 'loading',
    data: null,
    revision: 0,
    resetRevision: 0,
    syncStatus: 'idle',
    error: null,
    setData: () => undefined,
    saveData: async () => undefined,
    clearWorkspace: async () => undefined,
    pendingCount: 0,
    isClearing: false,
    cacheError: false,
    remoteNotice: null,
    dismissRemoteNotice: () => undefined,
    resetNotice: false,
    dismissResetNotice: () => undefined,
    retry: () => undefined,
  })
  const runtimeRef = useRef<SyncRuntime | null>(null)
  const onSessionRevokedRef = useRef(options.onSessionRevoked)
  onSessionRevokedRef.current = options.onSessionRevoked

  const retry = useCallback(() => {
    const runtime = runtimeRef.current
    if (runtime?.status === 'revoked') return
    if (runtime?.active && runtime.status === 'ready') {
      if (runtime.queue.length) void flushQueue(runtime)
      else void refreshFromServer(runtime)
      return
    }
    setAttempt((current) => current + 1)
  }, [])

  const enqueue = useCallback((action: SetStateAction<TimoData>): SyncPatch[] => {
    const runtime = runtimeRef.current
    if (!runtime?.active || runtime.status !== 'ready' || !runtime.data || runtime.isClearing) return []
    const next = typeof action === 'function' ? action(runtime.data) : action
    if (next === runtime.data) return []

    const patches = diffTimoData(runtime.data, next, runtime.revision)
    runtime.data = next
    if (patches.length) {
      runtime.queue.push(...patches)
      persistQueue(runtime)
      runtime.syncStatus = 'syncing'
      runtime.error = null
    }
    publish(runtime)
    return patches
  }, [])

  const setSyncedData = useCallback<Dispatch<SetStateAction<TimoData>>>((action) => {
    const patches = enqueue(action)
    const runtime = runtimeRef.current
    if (runtime && patches.length) void flushQueue(runtime)
  }, [enqueue])

  const saveData = useCallback(async (action: SetStateAction<TimoData>) => {
    const runtime = runtimeRef.current
    if (!runtime?.active || runtime.status !== 'ready' || runtime.isClearing) throw new Error('Workspace is not ready.')
    const resetRevision = runtime.resetRevision
    enqueue(action)
    await flushQueue(runtime)
    if (!runtime.active || runtime.resetRevision !== resetRevision) throw new Error('Workspace session changed or was cleared.')
    if (runtime.queue.length) throw runtime.error ?? new Error('Changes are not synced.')
  }, [enqueue])

  const clearWorkspace = useCallback(async () => {
    const runtime = runtimeRef.current
    if (!runtime?.active || !runtime.client || runtime.status !== 'ready' || runtime.isClearing) throw new Error('Workspace is not ready.')
    runtime.isClearing = true
    runtime.syncStatus = 'syncing'
    publish(runtime)
    try {
      const client = runtime.client
      const snapshot = await withSessionRecovery(runtime, () => clearCloudWorkspace(client, runtime.data?.settings.language ?? runtime.language))
      if (!runtime.active) throw new Error('Workspace session ended.')
      acceptSnapshot(runtime, snapshot, false)
      runtime.syncStatus = runtime.queue.length ? 'syncing' : 'synced'
      runtime.error = null
      runtime.resetNotice = false
    } catch (error) {
      if (runtime.active) { runtime.error = error; runtime.syncStatus = 'error' }
      throw error
    } finally {
      runtime.isClearing = false
      publish(runtime)
      if (runtime.active && runtime.queue.length) void flushQueue(runtime)
    }
  }, [])

  const dismissRemoteNotice = useCallback(() => {
    const runtime = runtimeRef.current
    if (!runtime?.active) return
    runtime.notices.shift()
    publish(runtime)
  }, [])

  const dismissResetNotice = useCallback(() => {
    const runtime = runtimeRef.current
    if (!runtime?.active) return
    runtime.resetNotice = false
    publish(runtime)
  }, [])

  useEffect(() => {
    if (runtimeRef.current) runtimeRef.current.active = false
    const runtime: SyncRuntime = {
      active: true,
      client,
      userId: userId ?? '',
      language,
      data: null as TimoData | null,
      serverData: null,
      revision: 0,
      journalRevision: 0,
      resetRevision: 0,
      queue: [] as SyncPatch[],
      running: false,
      flushPromise: null,
      isClearing: false,
      cacheError: false,
      notices: [],
      resetNotice: false,
      status: 'loading' as WorkspaceLoadStatus,
      syncStatus: 'idle' as WorkspaceSyncStatus,
      error: null as unknown | null,
      channel: null as RealtimeChannel | null,
      setState,
      setStateData: setSyncedData,
      saveData,
      clearWorkspace,
      dismissRemoteNotice,
      dismissResetNotice,
      retry,
      stopMonitoring: () => undefined,
      onSessionRevoked: () => onSessionRevokedRef.current?.(),
    }
    runtimeRef.current = runtime
    setState({
      status: 'loading',
      data: null,
      revision: 0,
      resetRevision: 0,
      syncStatus: 'idle',
      error: null,
      setData: setSyncedData,
      saveData,
      clearWorkspace,
      pendingCount: 0,
      isClearing: false,
      cacheError: false,
      remoteNotice: null,
      dismissRemoteNotice,
      resetNotice: false,
      dismissResetNotice,
      retry,
    })

    let stopHeartbeat: (() => void) | null = null
    let stopRevocationSubscription: (() => void) | null = null
    let stopRemoteChanges: (() => void) | null = null
    let heartbeatError: unknown = null
    runtime.stopMonitoring = () => {
      stopHeartbeat?.()
      stopRevocationSubscription?.()
      stopRemoteChanges?.()
      if (runtime.channel) {
        void client?.removeChannel(runtime.channel)
        runtime.channel = null
      }
    }
    if (!client || !userId || !sessionId) {
      runtime.status = 'error'
      runtime.error = new Error('A configured, verified device session is required.')
      publish(runtime)
    } else {
      void (async () => {
        try {
          try {
            await registerCurrentDevice(client)
          } catch (error) {
            if (isDeviceSessionDenied(error)) endRevokedSession(runtime)
            throw error
          }
          if (!runtime.active) return
          stopRevocationSubscription = subscribeToDeviceRevocation(
            client, userId, sessionId, () => endRevokedSession(runtime),
          )
          stopHeartbeat = startDeviceHeartbeat(client, {
            onRevoked: () => endRevokedSession(runtime),
            onError: (error) => {
              if (!runtime.active) return
              heartbeatError = error
              runtime.syncStatus = 'error'
              runtime.error = error
              publish(runtime)
            },
            onHealthy: () => {
              if (!runtime.active || runtime.status !== 'ready') return
              if (heartbeatError !== null && runtime.error === heartbeatError) {
                runtime.error = null
                runtime.syncStatus = runtime.queue.length || runtime.running ? 'syncing' : 'synced'
                publish(runtime)
              }
              heartbeatError = null
              void flushQueue(runtime)
            },
          })
          const snapshot = await withSessionRecovery(runtime, () => loadWorkspace(client, language))
          if (!runtime.active) return
          runtime.revision = snapshot.revision
          runtime.journalRevision = snapshot.revision
          runtime.resetRevision = snapshot.resetRevision
          runtime.serverData = snapshot.data
          runtime.queue = loadCachedPatches(userId, snapshot.resetRevision)
          runtime.data = applySyncPatches(snapshot.data, runtime.queue)
          runtime.status = 'ready'
          runtime.syncStatus = runtime.queue.length ? 'syncing' : 'synced'
          runtime.error = null

          runtime.channel = client.channel(`timo-workspace:${userId}`)
            .on('postgres_changes', {
              event: 'UPDATE',
              schema: 'public',
              table: 'timo_workspaces',
              filter: `user_id=eq.${userId}`,
            }, () => { void refreshFromServer(runtime) })
            .subscribe()
          stopRemoteChanges = subscribeToRemoteChanges(client, userId, sessionId, {
            // Workspace and journal tables can arrive in either order.
            getRevision: () => runtime.journalRevision,
            hasPendingEdits: () => runtime.queue.length > 0,
            onConflict: (notice) => {
              if (!runtime.active) return
              if (!runtime.notices.some((item) => item.sessionId === notice.sessionId)) runtime.notices.push(notice)
              publish(runtime)
            },
            onRemoteRevision: (change) => {
              runtime.journalRevision = Math.max(runtime.journalRevision, change.revision)
              void refreshFromServer(runtime)
            },
          })

          persistQueue(runtime)
          publish(runtime)
          if (runtime.queue.length) void flushQueue(runtime)
        } catch (error) {
          if (!runtime.active) return
          runtime.stopMonitoring()
          runtime.status = 'error'
          runtime.syncStatus = 'error'
          runtime.error = error
          publish(runtime)
        }
      })()
    }

    return () => {
      runtime.active = false
      runtime.stopMonitoring()
      if (runtimeRef.current === runtime) runtimeRef.current = null
    }
  }, [attempt, client, language, retry, sessionId, setSyncedData, setState, userId, saveData, clearWorkspace, dismissRemoteNotice, dismissResetNotice])

  return { ...state, setData: setSyncedData, saveData, clearWorkspace, dismissRemoteNotice, dismissResetNotice, retry }
}
