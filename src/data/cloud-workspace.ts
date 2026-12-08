import type { SupabaseClient } from '@supabase/supabase-js'
import type { LanguagePreference, TimoData } from '../domain/types'
import type { SyncCollection, SyncPatch } from './sync-patches'

export interface WorkspaceSnapshot {
  data: TimoData
  revision: number
  resetRevision: number
}

interface WorkspaceRpcResponse {
  data: TimoData
  revision: number
  reset_revision?: number
  resetRevision?: number
}

interface AccountPatchCache {
  version: 1
  pendingPatches: SyncPatch[]
}

const CACHE_PREFIX = 'timo-account-cache-v1:'
const collections = new Set<SyncCollection>([
  'tasks',
  'events',
  'topics',
  'roadmap',
  'learningPath',
  'learningMaterials',
  'practiceAttempts',
  'learningActivity',
  'learningChat',
  'expenses',
  'dailySummaries',
  'settings',
  'learningGoal',
  'schemaVersion',
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function decodeSnapshot(value: unknown): WorkspaceSnapshot {
  if (!isRecord(value) || !isRecord(value.data) || !isRecord(value.data.settings)) {
    throw new Error('Supabase returned an invalid Timo workspace.')
  }
  const data = value.data
  const collectionsAreArrays = [
    'tasks',
    'events',
    'topics',
    'roadmap',
    'learningPath',
    'learningMaterials',
    'practiceAttempts',
    'learningActivity',
    'learningChat',
    'expenses',
    'dailySummaries',
  ].every((key) => Array.isArray(data[key]))
  if (!collectionsAreArrays || data.schemaVersion !== 3) {
    throw new Error('Supabase returned an unsupported Timo workspace version.')
  }

  const revision = value.revision
  const resetRevision = value.reset_revision ?? value.resetRevision ?? 0
  if (
    typeof revision !== 'number'
    || !Number.isSafeInteger(revision)
    || revision < 0
    || typeof resetRevision !== 'number'
    || !Number.isSafeInteger(resetRevision)
    || resetRevision < 0
    || resetRevision > revision
  ) {
    throw new Error('Supabase returned invalid workspace revision metadata.')
  }
  return { data: data as unknown as TimoData, revision, resetRevision }
}

async function callWorkspaceRpc(
  client: SupabaseClient,
  name: string,
  args: Record<string, unknown>,
): Promise<WorkspaceSnapshot> {
  const { data, error } = await client.rpc(name, args)
  if (error) throw error
  return decodeSnapshot(data as WorkspaceRpcResponse)
}

export function loadWorkspace(
  client: SupabaseClient,
  language: LanguagePreference,
): Promise<WorkspaceSnapshot> {
  return callWorkspaceRpc(client, 'get_or_create_timo_workspace', {
    p_language: language,
  })
}

export function applyPatches(
  client: SupabaseClient,
  baseRevision: number,
  patches: SyncPatch[],
): Promise<WorkspaceSnapshot> {
  if (!Number.isSafeInteger(baseRevision) || baseRevision < 0) {
    return Promise.reject(new Error('Workspace base revision must be a non-negative integer.'))
  }
  return callWorkspaceRpc(client, 'apply_timo_patches', {
    p_base_revision: baseRevision,
    p_patches: patches,
  })
}

export function clearWorkspace(
  client: SupabaseClient,
  language: LanguagePreference,
): Promise<WorkspaceSnapshot> {
  return callWorkspaceRpc(client, 'clear_timo_workspace', {
    p_language: language,
  })
}

export function getAccountCacheKey(userId: string): string {
  if (!userId.trim()) throw new Error('A Supabase user ID is required for the account cache.')
  return `${CACHE_PREFIX}${userId}`
}

function getLocalStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

function isSyncPatch(value: unknown): value is SyncPatch {
  return isRecord(value)
    && (value.op === 'upsert' || value.op === 'delete' || value.op === 'merge')
    && typeof value.collection === 'string'
    && collections.has(value.collection as SyncCollection)
    && typeof value.key === 'string'
    && Number.isSafeInteger(value.baseRevision)
    && Number(value.baseRevision) >= 0
    && (value.changes === undefined || isRecord(value.changes))
    && (value.deletedFields === undefined
      || (Array.isArray(value.deletedFields) && value.deletedFields.every((field) => typeof field === 'string')))
}

function readCache(storage: Storage, userId: string): AccountPatchCache | null {
  try {
    const raw = storage.getItem(getAccountCacheKey(userId))
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (
      !isRecord(parsed)
      || parsed.version !== 1
      || !Array.isArray(parsed.pendingPatches)
      || !parsed.pendingPatches.every(isSyncPatch)
    ) return null
    return { version: 1, pendingPatches: parsed.pendingPatches }
  } catch {
    return null
  }
}

function writeCache(storage: Storage, userId: string, cache: AccountPatchCache): boolean {
  try {
    storage.setItem(getAccountCacheKey(userId), JSON.stringify(cache))
    return true
  } catch {
    return false
  }
}

export function loadCachedPatches(userId: string, resetRevision = 0): SyncPatch[] {
  const storage = getLocalStorage()
  if (!storage) return []
  const cache = readCache(storage, userId)
  if (!cache) return []

  const safeResetRevision = Number.isSafeInteger(resetRevision) && resetRevision >= 0
    ? resetRevision
    : 0
  const pendingPatches = cache.pendingPatches.filter((patch) => patch.baseRevision >= safeResetRevision)
  if (pendingPatches.length !== cache.pendingPatches.length) {
    writeCache(storage, userId, { version: 1, pendingPatches })
  }
  return pendingPatches
}

export function saveCachedPatches(userId: string, pendingPatches: SyncPatch[]): boolean {
  const storage = getLocalStorage()
  if (!storage) return false
  if (!pendingPatches.every(isSyncPatch)) return false
  return writeCache(storage, userId, { version: 1, pendingPatches })
}
