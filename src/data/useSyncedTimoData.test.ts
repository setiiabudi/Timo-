import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Task } from '../domain/types'
import { createEmptyData } from './seed'
import { getAccountCacheKey, saveCachedPatches } from './cloud-workspace'
import type { SyncPatch } from './sync-patches'
import { useSyncedTimoData } from './useSyncedTimoData'

const userId = 'user-1'
const sessionId = 'session-1'

function makeClient(
  rpcImplementation: (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>,
) {
  const channel = {
    on: vi.fn().mockReturnThis(),
    subscribe: vi.fn().mockReturnThis(),
  }
  const deviceChannel = { on: vi.fn().mockReturnThis(), subscribe: vi.fn().mockReturnThis() }
  const changesChannel = { on: vi.fn().mockReturnThis(), subscribe: vi.fn().mockReturnThis() }
  const rpc = vi.fn(rpcImplementation)
  const removeChannel = vi.fn().mockResolvedValue('ok')
  return {
    client: { rpc, channel: vi.fn((name: string) => name.startsWith('timo-device:') ? deviceChannel : name.startsWith('timo-changes:') ? changesChannel : channel), removeChannel } as unknown as SupabaseClient,
    rpc,
    channel,
    deviceChannel,
    changesChannel,
    removeChannel,
  }
}

function emptySnapshot(language: 'id' | 'en' = 'en') {
  const data = createEmptyData(language)
  return { data, revision: 0, reset_revision: 0 }
}

function makeTask(id: string): Task {
  return {
    id,
    title: id,
    subject: 'Biology',
    description: '',
    deadline: '',
    estimatedMinutes: 30,
    difficulty: 'Easy',
    importance: 3,
    createdAt: '2026-12-07T12:00:00.000Z',
    status: 'pending',
    checklist: [],
    sessions: [],
  }
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.useRealTimers())

describe('useSyncedTimoData', () => {
  it('registers the current device before loading a new empty workspace in the selected language', async () => {
    const { client, rpc } = makeClient(async (name, args) => {
      if (name === 'register_timo_device') return { data: { session_id: sessionId }, error: null }
      if (name === 'get_or_create_timo_workspace') {
        expect(args).toEqual({ p_language: 'id' })
        return { data: emptySnapshot('id'), error: null }
      }
      throw new Error(`Unexpected RPC: ${name}`)
    })

    const { result } = renderHook(() => useSyncedTimoData(client, userId, sessionId, 'id'))

    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.data?.tasks).toEqual([])
    expect(result.current.data?.settings.language).toBe('id')
    expect(rpc.mock.calls.map(([name]) => name)).toEqual([
      'register_timo_device',
      'get_or_create_timo_workspace',
    ])
  })

  it('persists edits through account-scoped patches without touching legacy workspace storage', async () => {
    const task: Task = {
      id: 'task-new',
      title: 'Read chapter',
      subject: 'Biology',
      description: '',
      deadline: '',
      estimatedMinutes: 30,
      difficulty: 'Easy',
      importance: 3,
      createdAt: '2026-12-07T12:00:00.000Z',
      status: 'pending',
      checklist: [],
      sessions: [],
    }
    const initial = emptySnapshot()
    const updated = {
      ...initial,
      data: { ...initial.data, tasks: [task] },
      revision: 1,
    }
    const { client, rpc } = makeClient(async (name) => {
      if (name === 'register_timo_device') return { data: { session_id: sessionId }, error: null }
      if (name === 'get_or_create_timo_workspace') return { data: initial, error: null }
      if (name === 'apply_timo_patches') return { data: updated, error: null }
      throw new Error(`Unexpected RPC: ${name}`)
    })
    const legacyGet = vi.spyOn(Storage.prototype, 'getItem')
    const legacySet = vi.spyOn(Storage.prototype, 'setItem')

    const { result } = renderHook(() => useSyncedTimoData(client, userId, sessionId, 'en'))
    await waitFor(() => expect(result.current.status).toBe('ready'))

    act(() => {
      result.current.setData((current) => ({ ...current, tasks: [task] }))
    })

    await waitFor(() => expect(result.current.syncStatus).toBe('synced'))
    expect(rpc).toHaveBeenCalledWith('apply_timo_patches', expect.objectContaining({
      p_base_revision: 0,
      p_patches: expect.arrayContaining([
        expect.objectContaining({ op: 'upsert', collection: 'tasks', key: task.id }),
      ]),
    }))
    expect(rpc.mock.calls.every(([, args]) => !('p_user_id' in args))).toBe(true)
    expect(legacyGet).not.toHaveBeenCalledWith('timo-data-v1')
    expect(legacySet).not.toHaveBeenCalledWith('timo-data-v1', expect.anything())
    legacyGet.mockRestore()
    legacySet.mockRestore()
  })

  it('replays this account’s cached patches and clears the cache after server confirmation', async () => {
    const task = makeTask('cached-task')
    const cachedPatch: SyncPatch = {
      op: 'upsert',
      collection: 'tasks',
      key: task.id,
      changes: { '': task },
      baseRevision: 0,
    }
    saveCachedPatches(userId, [cachedPatch])
    const initial = emptySnapshot()
    const confirmed = {
      ...initial,
      data: { ...initial.data, tasks: [task] },
      revision: 1,
    }
    const { client, rpc } = makeClient(async (name) => {
      if (name === 'register_timo_device') return { data: { session_id: sessionId }, error: null }
      if (name === 'get_or_create_timo_workspace') return { data: initial, error: null }
      if (name === 'apply_timo_patches') return { data: confirmed, error: null }
      throw new Error(`Unexpected RPC: ${name}`)
    })

    const { result } = renderHook(() => useSyncedTimoData(client, userId, sessionId, 'en'))

    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.data?.tasks.map((item) => item.id)).toEqual([task.id])
    await waitFor(() => expect(result.current.syncStatus).toBe('synced'))
    expect(rpc).toHaveBeenCalledWith('apply_timo_patches', {
      p_base_revision: 0,
      p_patches: [cachedPatch],
    })
    expect(JSON.parse(localStorage.getItem(getAccountCacheKey(userId))!).pendingPatches).toEqual([])
  })

  it('does not load a workspace when device registration fails', async () => {
    const registrationError = new Error('this device session has been revoked')
    const { client, rpc } = makeClient(async () => ({ data: null, error: registrationError }))
    const { result } = renderHook(() => useSyncedTimoData(client, userId, sessionId, 'en'))

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.data).toBeNull()
    expect(rpc).toHaveBeenCalledTimes(1)
  })

  it('subscribes to workspace changes and removes the channel on unmount', async () => {
    const { client, channel, removeChannel } = makeClient(async (name) => ({
      data: name === 'get_or_create_timo_workspace' ? emptySnapshot() : { session_id: sessionId },
      error: null,
    }))
    const { result, unmount } = renderHook(() => useSyncedTimoData(client, userId, sessionId, 'en'))
    await waitFor(() => expect(result.current.status).toBe('ready'))

    expect(client.channel).toHaveBeenCalled()
    expect(channel.on).toHaveBeenCalledWith('postgres_changes', expect.objectContaining({
      schema: 'public',
      table: 'timo_workspaces',
      filter: `user_id=eq.${userId}`,
    }), expect.any(Function))

    unmount()
    expect(removeChannel).toHaveBeenCalledWith(channel)
  })

  it('does not replace a newer Realtime snapshot with a late, older patch response', async () => {
    let resolvePatch!: (response: { data: unknown; error: null }) => void
    const pendingPatch = new Promise<{ data: unknown; error: null }>((resolve) => { resolvePatch = resolve })
    const localTask = makeTask('local-task')
    const remoteTask = makeTask('remote-task')
    const initial = emptySnapshot()
    const latest = {
      ...initial,
      data: { ...initial.data, tasks: [localTask, remoteTask] },
      revision: 2,
    }
    const older = {
      ...initial,
      data: { ...initial.data, tasks: [localTask] },
      revision: 1,
    }
    const { client, rpc, channel } = makeClient(async (name) => {
      if (name === 'register_timo_device') return { data: { session_id: sessionId }, error: null }
      if (name === 'get_or_create_timo_workspace') {
        return { data: rpc.mock.calls.filter(([called]) => called === name).length === 1 ? initial : latest, error: null }
      }
      if (name === 'apply_timo_patches') return pendingPatch
      throw new Error(`Unexpected RPC: ${name}`)
    })
    const { result } = renderHook(() => useSyncedTimoData(client, userId, sessionId, 'en'))
    await waitFor(() => expect(result.current.status).toBe('ready'))

    act(() => result.current.setData((current) => ({ ...current, tasks: [localTask] })))
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('apply_timo_patches', expect.any(Object)))

    const realtimeCallback = channel.on.mock.calls[0][2] as () => void
    act(() => realtimeCallback())
    await waitFor(() => expect(result.current.revision).toBe(2))
    expect(result.current.data?.tasks.map((task) => task.id)).toEqual(['local-task', 'remote-task'])

    await act(async () => {
      resolvePatch({ data: older, error: null })
      await pendingPatch
    })

    expect(result.current.revision).toBe(2)
    expect(result.current.data?.tasks.map((task) => task.id)).toEqual(['local-task', 'remote-task'])
  })

  it('heartbeats a loaded workspace every 30 seconds and cleans both subscriptions and the timer on unmount', async () => {
    vi.useFakeTimers()
    const { client, rpc, channel, deviceChannel, removeChannel } = makeClient(async (name) => ({
      data: name === 'get_or_create_timo_workspace' ? emptySnapshot() : true,
      error: null,
    }))
    const { result, unmount } = renderHook(() => useSyncedTimoData(client, userId, sessionId, 'en'))
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    expect(result.current.status).toBe('ready')

    await act(async () => { await vi.advanceTimersByTimeAsync(30_000) })
    expect(rpc).toHaveBeenCalledWith('heartbeat_timo_device')

    unmount()
    expect(removeChannel).toHaveBeenCalledWith(channel)
    expect(removeChannel).toHaveBeenCalledWith(deviceChannel)
    const previousCalls = rpc.mock.calls.length
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000) })
    expect(rpc).toHaveBeenCalledTimes(previousCalls)
  })

  it('clears the in-memory workspace and blocks further writes as soon as this device is revoked', async () => {
    const onSessionRevoked = vi.fn().mockResolvedValue(undefined)
    let resolvePatch!: (response: { data: unknown; error: null }) => void
    const pendingPatch = new Promise<{ data: unknown; error: null }>((resolve) => { resolvePatch = resolve })
    const { client, rpc, channel, deviceChannel, removeChannel } = makeClient(async (name) => {
      if (name === 'get_or_create_timo_workspace') return { data: emptySnapshot(), error: null }
      if (name === 'apply_timo_patches') return pendingPatch
      return { data: true, error: null }
    })
    const { result } = renderHook(() => useSyncedTimoData(client, userId, sessionId, 'en', { onSessionRevoked }))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    act(() => result.current.setData((current) => ({ ...current, tasks: [makeTask('pending-task')] })))

    const receive = deviceChannel.on.mock.calls[0]?.[2] as (payload: unknown) => void
    expect(receive).toBeTypeOf('function')
    act(() => receive({ new: { user_id: userId, session_id: sessionId, revoked_at: '2026-12-07T12:00:00.000Z' } }))

    expect(result.current.status).toBe('revoked')
    expect(result.current.data).toBeNull()
    expect(onSessionRevoked).toHaveBeenCalledTimes(1)
    expect(removeChannel).toHaveBeenCalledWith(channel)
    expect(removeChannel).toHaveBeenCalledWith(deviceChannel)
    const previousCalls = rpc.mock.calls.length
    act(() => {
      result.current.setData((current) => ({ ...current, tasks: [makeTask('blocked-task')] }))
      result.current.retry()
      window.dispatchEvent(new Event('online'))
    })
    await act(async () => {
      resolvePatch({ data: { ...emptySnapshot(), revision: 1 }, error: null })
      await pendingPatch
    })
    expect(result.current.data).toBeNull()
    expect(result.current.status).toBe('revoked')
    expect(rpc).toHaveBeenCalledTimes(previousCalls)
  })

  it('fails closed when the current device is already revoked during registration', async () => {
    const onSessionRevoked = vi.fn().mockResolvedValue(undefined)
    const { client, rpc } = makeClient(async () => ({
      data: null,
      error: { code: '42501', message: 'this device session has been revoked' },
    }))
    const { result } = renderHook(() => useSyncedTimoData(client, userId, sessionId, 'en', { onSessionRevoked }))

    await waitFor(() => expect(result.current.status).toBe('revoked'))
    expect(result.current.data).toBeNull()
    expect(onSessionRevoked).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledTimes(1)
  })

  it('recovers from a transient heartbeat error without signing out or losing the current workspace', async () => {
    vi.useFakeTimers()
    let heartbeatCalls = 0
    const error = new TypeError('Failed to fetch')
    const onSessionRevoked = vi.fn()
    const { client } = makeClient(async (name) => {
      if (name === 'get_or_create_timo_workspace') return { data: emptySnapshot(), error: null }
      if (name === 'heartbeat_timo_device' && heartbeatCalls++ === 0) throw error
      return { data: true, error: null }
    })
    const { result } = renderHook(() => useSyncedTimoData(client, userId, sessionId, 'en', { onSessionRevoked }))
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    await act(async () => { await vi.advanceTimersByTimeAsync(30_000) })

    expect(result.current.status).toBe('ready')
    expect(result.current.data).not.toBeNull()
    expect(result.current.syncStatus).toBe('error')
    expect(result.current.error).toBe(error)

    await act(async () => { await vi.advanceTimersByTimeAsync(30_000) })
    expect(result.current.syncStatus).toBe('synced')
    expect(result.current.error).toBeNull()
    expect(onSessionRevoked).not.toHaveBeenCalled()
  })

  it('detects revocation through the heartbeat when no Realtime event is delivered', async () => {
    vi.useFakeTimers()
    const onSessionRevoked = vi.fn()
    const { client, rpc, removeChannel } = makeClient(async (name) => {
      if (name === 'get_or_create_timo_workspace') return { data: emptySnapshot(), error: null }
      if (name === 'heartbeat_timo_device') return {
        data: null, error: { code: '42501', message: 'device session is not registered or has been revoked' },
      }
      return { data: true, error: null }
    })
    const { result } = renderHook(() => useSyncedTimoData(client, userId, sessionId, 'en', { onSessionRevoked }))
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    expect(result.current.status).toBe('ready')

    await act(async () => { await vi.advanceTimersByTimeAsync(90_000) })
    expect(result.current.status).toBe('revoked')
    expect(result.current.data).toBeNull()
    expect(onSessionRevoked).toHaveBeenCalledTimes(1)
    expect(removeChannel).toHaveBeenCalledTimes(3)
    expect(rpc.mock.calls.filter(([name]) => name === 'heartbeat_timo_device')).toHaveLength(1)
  })

  it('rejects a workspace response arriving after the session was revoked during startup', async () => {
    let resolveWorkspace!: (response: { data: unknown; error: null }) => void
    const pendingWorkspace = new Promise<{ data: unknown; error: null }>((resolve) => { resolveWorkspace = resolve })
    const onSessionRevoked = vi.fn()
    const { client, rpc, deviceChannel } = makeClient(async (name) => name === 'get_or_create_timo_workspace'
      ? pendingWorkspace
      : { data: true, error: null })
    const { result } = renderHook(() => useSyncedTimoData(client, userId, sessionId, 'en', { onSessionRevoked }))
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('get_or_create_timo_workspace', expect.any(Object)))
    const receive = deviceChannel.on.mock.calls[0][2] as (payload: unknown) => void

    await act(async () => {
      receive({ new: { user_id: userId, session_id: sessionId, revoked_at: '2026-12-07T12:00:00.000Z' } })
      resolveWorkspace({ data: emptySnapshot(), error: null })
      await pendingWorkspace
    })

    expect(result.current.status).toBe('revoked')
    expect(result.current.data).toBeNull()
    expect(onSessionRevoked).toHaveBeenCalledTimes(1)
    expect(client.channel).not.toHaveBeenCalledWith(`timo-workspace:${userId}`)
  })

  it('signs out only after a denied patch write is confirmed by heartbeat denial', async () => {
    const onSessionRevoked = vi.fn()
    const { client } = makeClient(async (name) => {
      if (name === 'get_or_create_timo_workspace') return { data: emptySnapshot(), error: null }
      if (name === 'apply_timo_patches' || name === 'heartbeat_timo_device') return {
        data: null, error: { code: '42501', message: 'active device session required' },
      }
      return { data: true, error: null }
    })
    const { result } = renderHook(() => useSyncedTimoData(client, userId, sessionId, 'en', { onSessionRevoked }))
    await waitFor(() => expect(result.current.status).toBe('ready'))

    act(() => result.current.setData((current) => ({ ...current, tasks: [makeTask('denied-task')] })))

    await waitFor(() => expect(result.current.status).toBe('revoked'))
    expect(result.current.data).toBeNull()
    expect(onSessionRevoked).toHaveBeenCalledTimes(1)
  })

  it.each(['write', 'refresh'] as const)(
    'recovers an expired heartbeat during %s without treating a suspended tab as revoked',
    async (operation) => {
      let resolveHeartbeat!: (response: { data: true; error: null }) => void
      const pendingHeartbeat = new Promise<{ data: true; error: null }>((resolve) => { resolveHeartbeat = resolve })
      let heartbeatFresh = false
      let workspaceLoaded = false
      const onSessionRevoked = vi.fn()
      const task = makeTask('resumed-task')
      const confirmed = {
        ...emptySnapshot(),
        data: { ...createEmptyData(), tasks: [task] },
        revision: 1,
      }
      const { client, rpc, channel } = makeClient(async (name) => {
        if (name === 'register_timo_device') return { data: true, error: null }
        if (name === 'heartbeat_timo_device') {
          const response = await pendingHeartbeat
          heartbeatFresh = true
          return response
        }
        if (name === 'get_or_create_timo_workspace' && !workspaceLoaded) {
          workspaceLoaded = true
          return { data: emptySnapshot(), error: null }
        }
        if (!heartbeatFresh) return {
          data: null,
          error: { code: '42501', message: 'active device session required' },
        }
        return { data: confirmed, error: null }
      })
      const { result } = renderHook(() => useSyncedTimoData(client, userId, sessionId, 'en', { onSessionRevoked }))
      await waitFor(() => expect(result.current.status).toBe('ready'))

      act(() => {
        window.dispatchEvent(new Event('focus'))
        if (operation === 'write') result.current.setData((current) => ({ ...current, tasks: [task] }))
        else {
          const receive = channel.on.mock.calls[0][2] as () => void
          receive()
        }
      })
      await act(async () => { await Promise.resolve() })

      expect(result.current.status).toBe('ready')
      expect(result.current.data).not.toBeNull()
      expect(onSessionRevoked).not.toHaveBeenCalled()
      await act(async () => {
        resolveHeartbeat({ data: true, error: null })
        await pendingHeartbeat
      })

      await waitFor(() => expect(result.current.revision).toBe(1))
      expect(result.current.status).toBe('ready')
      expect(result.current.data?.tasks.map((item) => item.id)).toEqual([task.id])
      expect(onSessionRevoked).not.toHaveBeenCalled()
      const callName = operation === 'write' ? 'apply_timo_patches' : 'get_or_create_timo_workspace'
      expect(rpc.mock.calls.filter(([name]) => name === callName)).toHaveLength(operation === 'write' ? 2 : 3)
    },
  )

  it('keeps pending edits when session recovery cannot reach the server', async () => {
    const onSessionRevoked = vi.fn()
    const networkError = new TypeError('Failed to fetch')
    const { client } = makeClient(async (name) => {
      if (name === 'get_or_create_timo_workspace') return { data: emptySnapshot(), error: null }
      if (name === 'apply_timo_patches') return {
        data: null, error: { code: '42501', message: 'active device session required' },
      }
      if (name === 'heartbeat_timo_device') throw networkError
      return { data: true, error: null }
    })
    const { result } = renderHook(() => useSyncedTimoData(client, userId, sessionId, 'en', { onSessionRevoked }))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    const task = makeTask('unsynced-task')
    act(() => result.current.setData((current) => ({ ...current, tasks: [task] })))

    await waitFor(() => expect(result.current.syncStatus).toBe('error'))
    expect(result.current.status).toBe('ready')
    expect(result.current.data?.tasks.map((item) => item.id)).toEqual([task.id])
    expect(onSessionRevoked).not.toHaveBeenCalled()
    expect(JSON.parse(localStorage.getItem(getAccountCacheKey(userId))!).pendingPatches).toHaveLength(1)
  })

  it('keeps every unacknowledged patch cached when a second edit is made during an in-flight save', async () => {
    const pending = new Promise<{ data: unknown; error: null }>(() => undefined)
    const { client } = makeClient(async (name) => name === 'get_or_create_timo_workspace'
      ? { data: emptySnapshot(), error: null }
      : name === 'apply_timo_patches' ? pending : { data: true, error: null })
    const { result } = renderHook(() => useSyncedTimoData(client, userId, sessionId, 'en'))
    await waitFor(() => expect(result.current.status).toBe('ready'))

    act(() => result.current.setData((current) => ({ ...current, tasks: [makeTask('first')] })))
    act(() => result.current.setData((current) => ({ ...current, tasks: [...current.tasks, makeTask('second')] })))

    const cache = JSON.parse(localStorage.getItem(getAccountCacheKey(userId))!)
    expect(cache.pendingPatches.map((patch: SyncPatch) => patch.key)).toEqual(['first', 'second'])
    expect(result.current.pendingCount).toBe(2)
  })

  it('notifies about a remote commit while local edits are in flight, without losing either edit', async () => {
    let resolveWrite!: (value: { data: unknown; error: null }) => void
    const write = new Promise<{ data: unknown; error: null }>((resolve) => { resolveWrite = resolve })
    let loaded = false
    const remote = { ...emptySnapshot(), data: { ...createEmptyData(), tasks: [makeTask('remote')] }, revision: 1 }
    const final = { ...remote, data: { ...remote.data, tasks: [makeTask('remote'), makeTask('local')] }, revision: 2 }
    const { client, changesChannel } = makeClient(async (name) => {
      if (name === 'get_or_create_timo_workspace') {
        const snapshot = loaded ? remote : emptySnapshot()
        loaded = true
        return { data: snapshot, error: null }
      }
      if (name === 'apply_timo_patches') return write
      return { data: true, error: null }
    })
    const { result } = renderHook(() => useSyncedTimoData(client, userId, sessionId, 'en'))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    act(() => result.current.setData((current) => ({ ...current, tasks: [makeTask('local')] })))
    const receive = changesChannel.on.mock.calls[0]?.[2] as (payload: unknown) => void
    expect(receive).toBeTypeOf('function')
    act(() => receive({ new: { user_id: userId, session_id: 'other-device', revision: 1, patches: [], is_reset: false } }))

    await waitFor(() => expect(result.current.revision).toBe(1))
    expect(result.current.remoteNotice).toEqual({ sessionId: 'other-device', revision: 1 })
    expect(result.current.data?.tasks.map((task) => task.id)).toEqual(['remote', 'local'])
    act(() => result.current.dismissRemoteNotice())
    expect(result.current.remoteNotice).toBeNull()
    await act(async () => { resolveWrite({ data: final, error: null }); await write })
    expect(result.current.revision).toBe(2)
    expect(result.current.pendingCount).toBe(0)
    expect(result.current.data?.tasks.map((task) => task.id)).toEqual(['remote', 'local'])
  })

  it('discards pre-reset patches even if their stale RPC rejection arrives after a remote clear', async () => {
    let rejectWrite!: (value: { data: null; error: unknown }) => void
    const write = new Promise<{ data: null; error: unknown }>((resolve) => { rejectWrite = resolve })
    let loaded = false
    const reset = { ...emptySnapshot(), revision: 3, reset_revision: 3 }
    const { client, channel } = makeClient(async (name) => {
      if (name === 'get_or_create_timo_workspace') {
        const snapshot = loaded ? reset : emptySnapshot()
        loaded = true
        return { data: snapshot, error: null }
      }
      if (name === 'apply_timo_patches') return write
      return { data: true, error: null }
    })
    const { result } = renderHook(() => useSyncedTimoData(client, userId, sessionId, 'en'))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    act(() => result.current.setData((current) => ({ ...current, tasks: [makeTask('stale')] })))
    act(() => (channel.on.mock.calls[0][2] as () => void)())
    await waitFor(() => expect(result.current.resetRevision).toBe(3))
    await act(async () => {
      rejectWrite({ data: null, error: { code: '40001', message: 'workspace was cleared' } })
      await write
    })
    expect(result.current.data?.tasks).toEqual([])
    expect(result.current.pendingCount).toBe(0)
    expect(result.current.resetNotice).toBe(true)
    expect(result.current.syncStatus).toBe('synced')
    expect(JSON.parse(localStorage.getItem(getAccountCacheKey(userId))!).pendingPatches).toEqual([])
  })

  it('clears only the cloud workspace and invalidates earlier local edits without signing out', async () => {
    const { client, rpc } = makeClient(async (name) => ({
      data: name === 'get_or_create_timo_workspace' ? emptySnapshot('id')
        : name === 'clear_timo_workspace' ? { ...emptySnapshot('id'), revision: 4, reset_revision: 4 }
          : true,
      error: null,
    }))
    const { result } = renderHook(() => useSyncedTimoData(client, userId, sessionId, 'id'))
    await waitFor(() => expect(result.current.status).toBe('ready'))

    await act(async () => { await result.current.clearWorkspace() })

    expect(rpc).toHaveBeenCalledWith('clear_timo_workspace', { p_language: 'id' })
    expect(result.current.data?.tasks).toEqual([])
    expect(result.current.resetRevision).toBe(4)
    expect(result.current.status).toBe('ready')
  })

  it('waits for server acknowledgement before saveData resolves and rejects failed saves', async () => {
    let resolveWrite!: (value: { data: unknown; error: unknown }) => void
    const write = new Promise<{ data: unknown; error: unknown }>((resolve) => { resolveWrite = resolve })
    const { client } = makeClient(async (name) => name === 'get_or_create_timo_workspace'
      ? { data: emptySnapshot(), error: null } : name === 'apply_timo_patches' ? write : { data: true, error: null })
    const { result } = renderHook(() => useSyncedTimoData(client, userId, sessionId, 'en'))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    const settled = vi.fn()
    let saving!: Promise<void>
    act(() => {
      saving = result.current.saveData((current) => ({ ...current, settings: { ...current.settings, displayName: 'Nadia' } }))
      void saving.then(() => settled('success'), () => settled('error'))
    })
    expect(settled).not.toHaveBeenCalled()
    await act(async () => {
      resolveWrite({ data: null, error: new TypeError('Failed to fetch') })
      await saving.catch(() => undefined)
    })
    expect(settled).toHaveBeenCalledWith('error')
    expect(result.current.data?.settings.displayName).toBe('Nadia')
  })

  it('still emits a conflict when the workspace UPDATE arrives before its change-journal INSERT', async () => {
    let loaded = false
    const pendingWrite = new Promise<{ data: unknown; error: unknown }>(() => undefined)
    const remote = { ...emptySnapshot(), revision: 1 }
    const { client, channel, changesChannel } = makeClient(async (name) => {
      if (name === 'get_or_create_timo_workspace') {
        const snapshot = loaded ? remote : emptySnapshot()
        loaded = true
        return { data: snapshot, error: null }
      }
      if (name === 'apply_timo_patches') return pendingWrite
      return { data: true, error: null }
    })
    const { result } = renderHook(() => useSyncedTimoData(client, userId, sessionId, 'en'))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    act(() => result.current.setData((current) => ({ ...current, tasks: [makeTask('local')] })))
    act(() => (channel.on.mock.calls[0][2] as () => void)())
    await waitFor(() => expect(result.current.revision).toBe(1))
    const receive = changesChannel.on.mock.calls[0][2] as (payload: unknown) => void
    act(() => receive({ new: { user_id: userId, session_id: 'other-device', revision: 1, patches: [], is_reset: false } }))

    expect(result.current.remoteNotice).toEqual({ sessionId: 'other-device', revision: 1 })
  })

  it('does not report a retry of identical optimistic settings as saved while its patch remains rejected', async () => {
    const { client } = makeClient(async (name) => name === 'get_or_create_timo_workspace'
      ? { data: emptySnapshot(), error: null }
      : name === 'apply_timo_patches' ? { data: null, error: new TypeError('Failed to fetch') }
        : { data: true, error: null })
    const { result } = renderHook(() => useSyncedTimoData(client, userId, sessionId, 'en'))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    const action = (current: ReturnType<typeof createEmptyData>) => ({
      ...current, settings: { ...current.settings, displayName: 'Nadia' },
    })
    await act(async () => { await expect(result.current.saveData(action)).rejects.toBeTruthy() })
    await act(async () => { await expect(result.current.saveData(action)).rejects.toBeTruthy() })
    expect(result.current.pendingCount).toBe(1)
  })
})
