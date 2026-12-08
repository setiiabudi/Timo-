import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createEmptyData } from './seed'
import type { SyncPatch } from './sync-patches'
import {
  applyPatches,
  clearWorkspace,
  getAccountCacheKey,
  loadCachedPatches,
  loadWorkspace,
  saveCachedPatches,
} from './cloud-workspace'

const emptyWorkspace = {
  data: createEmptyData(),
  revision: 0,
  reset_revision: 0,
}

function rpcClient(response: { data: unknown; error: unknown }) {
  const rpc = vi.fn().mockResolvedValue(response)
  return { client: { rpc } as unknown as SupabaseClient, rpc }
}

const patch: SyncPatch = {
  op: 'upsert',
  collection: 'tasks',
  key: 'task-1',
  changes: { '': { id: 'task-1', title: 'Essay' } },
  baseRevision: 0,
}

beforeEach(() => localStorage.clear())

describe('cloud workspace repository', () => {
  it('initializes first-login users with the selected language and an empty workspace', async () => {
    const response = { ...emptyWorkspace, data: { ...emptyWorkspace.data, settings: { ...emptyWorkspace.data.settings, language: 'id' as const } } }
    const { client, rpc } = rpcClient({ data: response, error: null })

    const result = await loadWorkspace(client, 'id')

    expect(rpc).toHaveBeenCalledWith('get_or_create_timo_workspace', { p_language: 'id' })
    expect(result).toEqual({ data: response.data, revision: 0, resetRevision: 0 })
    expect(result.data.tasks).toEqual([])
  })

  it('loads the server workspace and revision for an existing account', async () => {
    const existing = {
      ...createEmptyData(),
      tasks: [{ id: 'task-remote', title: 'Remote task' }] as never,
    }
    const { client, rpc } = rpcClient({
      data: { data: existing, revision: 18, reset_revision: 6 },
      error: null,
    })

    const result = await loadWorkspace(client, 'en')

    expect(rpc).toHaveBeenCalledWith('get_or_create_timo_workspace', { p_language: 'en' })
    expect(result).toEqual({ data: existing, revision: 18, resetRevision: 6 })
  })

  it('submits patches with the base revision and relies on the signed-in client session', async () => {
    const response = { ...emptyWorkspace, revision: 1 }
    const { client, rpc } = rpcClient({ data: response, error: null })

    await applyPatches(client, 0, [patch])

    expect(rpc).toHaveBeenCalledWith('apply_timo_patches', {
      p_base_revision: 0,
      p_patches: [patch],
    })
    expect(rpc.mock.calls[0][1]).not.toHaveProperty('user_id')
  })

  it('surfaces a server rejection for patches older than a workspace reset', async () => {
    const staleResetError = new Error('a queued patch predates the workspace clear')
    const { client } = rpcClient({ data: null, error: staleResetError })

    await expect(applyPatches(client, 6, [{ ...patch, baseRevision: 4 }])).rejects.toBe(staleResetError)
  })

  it('clears only the Timo workspace using the selected language', async () => {
    const reset = { ...emptyWorkspace, revision: 7, reset_revision: 7 }
    const { client, rpc } = rpcClient({ data: reset, error: null })

    const result = await clearWorkspace(client, 'id')

    expect(rpc).toHaveBeenCalledWith('clear_timo_workspace', { p_language: 'id' })
    expect(result).toEqual({ data: reset.data, revision: 7, resetRevision: 7 })
  })
})

describe('account-scoped patch cache', () => {
  it('uses a user-specific key and never shares pending patches across accounts', () => {
    const patchA = { ...patch, key: 'task-a' }
    const patchB = { ...patch, key: 'task-b' }
    expect(getAccountCacheKey('user-a')).toBe('timo-account-cache-v1:user-a')

    expect(saveCachedPatches('user-a', [patchA])).toBe(true)
    expect(saveCachedPatches('user-b', [patchB])).toBe(true)

    expect(loadCachedPatches('user-a')).toEqual([patchA])
    expect(loadCachedPatches('user-b')).toEqual([patchB])
    expect(localStorage.getItem('timo-data-v1')).toBeNull()
  })

  it('discards and persists patches older than the server reset revision', () => {
    const patches = [
      { ...patch, key: 'before-clear', baseRevision: 4 },
      { ...patch, key: 'after-clear', baseRevision: 6 },
    ]
    saveCachedPatches('user-a', patches)

    expect(loadCachedPatches('user-a', 6)).toEqual([patches[1]])
    expect(JSON.parse(localStorage.getItem(getAccountCacheKey('user-a'))!)).toEqual({
      version: 1,
      pendingPatches: [patches[1]],
    })
  })

  it('returns no cached patches for an unknown account', () => {
    expect(loadCachedPatches('user-b')).toEqual([])
  })
})
