import type { TimoData } from '../domain/types'

export type SyncCollection =
  | 'tasks'
  | 'events'
  | 'topics'
  | 'roadmap'
  | 'learningPath'
  | 'learningMaterials'
  | 'practiceAttempts'
  | 'learningActivity'
  | 'learningChat'
  | 'expenses'
  | 'dailySummaries'
  | 'settings'
  | 'learningGoal'
  | 'schemaVersion'

export interface SyncPatch {
  op: 'upsert' | 'delete' | 'merge'
  collection: SyncCollection
  key: string
  changes?: Record<string, unknown>
  deletedFields?: string[]
  baseRevision: number
}

export interface CommittedPatchBatch {
  revision: number
  sessionId: string
  patches: SyncPatch[]
}

const collectionKeys: Partial<Record<SyncCollection, string>> = {
  tasks: 'id',
  events: 'id',
  topics: 'id',
  roadmap: 'id',
  learningPath: 'id',
  learningMaterials: 'moduleId',
  practiceAttempts: 'id',
  learningActivity: 'id',
  learningChat: 'id',
  expenses: 'id',
  dailySummaries: 'date',
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function sameValue(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

function escapePointerSegment(value: string): string {
  return value.replace(/~/g, '~0').replace(/\//g, '~1')
}

function pointer(parent: string, segment: string): string {
  return `${parent}/${escapePointerSegment(segment)}`
}

function itemKey(item: unknown, keyField: string): string | null {
  if (!isRecord(item)) return null
  const key = item[keyField]
  return typeof key === 'string' || typeof key === 'number' ? String(key) : null
}

function diffValue(
  previous: unknown,
  next: unknown,
  path: string,
  changes: Record<string, unknown>,
  deletedFields: string[],
  collection: SyncCollection,
): void {
  if (sameValue(previous, next)) return

  if (Array.isArray(previous) && Array.isArray(next)) {
    const previousKeys = previous.map((item) => itemKey(item, 'id'))
    const nextKeys = next.map((item) => itemKey(item, 'id'))
    const keyedObjects = previous.every((item) => itemKey(item, 'id') !== null)
      && next.every((item) => itemKey(item, 'id') !== null)

    if (!keyedObjects) {
      changes[path] = next
      return
    }

    const previousById = new Map(previous.map((item, index) => [previousKeys[index]!, item]))
    const nextById = new Map(next.map((item, index) => [nextKeys[index]!, item]))
    for (const [id, nextItem] of nextById) {
      const itemPath = pointer(path, `@id:${id}`)
      if (!previousById.has(id)) changes[itemPath] = nextItem
      else diffValue(previousById.get(id), nextItem, itemPath, changes, deletedFields, collection)
    }
    for (const id of previousById.keys()) {
      if (!nextById.has(id)) deletedFields.push(pointer(path, `@id:${id}`))
    }
    return
  }

  if (isRecord(previous) && isRecord(next)) {
    const keys = new Set([...Object.keys(previous), ...Object.keys(next)])
    for (const key of keys) {
      if (collection === 'settings' && key === 'email' && path === '') continue
      const fieldPath = pointer(path, key)
      if (!(key in next) || next[key] === undefined) deletedFields.push(fieldPath)
      else if (!(key in previous)) changes[fieldPath] = next[key]
      else diffValue(previous[key], next[key], fieldPath, changes, deletedFields, collection)
    }
    return
  }

  changes[path] = next
}

function diffRecord(
  previous: unknown,
  next: unknown,
  collection: SyncCollection,
  key: string,
  baseRevision: number,
): SyncPatch | null {
  const changes: Record<string, unknown> = {}
  const deletedFields: string[] = []
  diffValue(previous, next, '', changes, deletedFields, collection)
  if (!Object.keys(changes).length && !deletedFields.length) return null
  return { op: 'merge', collection, key, changes, deletedFields, baseRevision }
}

export function diffTimoData(previous: TimoData, next: TimoData, baseRevision: number): SyncPatch[] {
  const patches: SyncPatch[] = []

  for (const [collection, keyField] of Object.entries(collectionKeys) as Array<[SyncCollection, string]>) {
    const before = previous[collection] as unknown[]
    const after = next[collection] as unknown[]
    const beforeMap = new Map(before.map((item) => [itemKey(item, keyField)!, item]))
    const afterMap = new Map(after.map((item) => [itemKey(item, keyField)!, item]))

    for (const [key, value] of afterMap) {
      if (!beforeMap.has(key)) {
        patches.push({ op: 'upsert', collection, key, changes: { '': value }, baseRevision })
      } else {
        const patch = diffRecord(beforeMap.get(key), value, collection, key, baseRevision)
        if (patch) patches.push(patch)
      }
    }
    for (const key of beforeMap.keys()) {
      if (!afterMap.has(key)) patches.push({ op: 'delete', collection, key, baseRevision })
    }
  }

  const settingsPatch = diffRecord(previous.settings, next.settings, 'settings', 'singleton', baseRevision)
  if (settingsPatch) patches.push(settingsPatch)
  const goalPatch = diffRecord(previous.learningGoal, next.learningGoal, 'learningGoal', 'singleton', baseRevision)
  if (goalPatch) patches.push({ ...goalPatch, op: previous.learningGoal === null ? 'upsert' : next.learningGoal === null ? 'delete' : 'merge' })
  if (previous.schemaVersion !== next.schemaVersion) {
    patches.push({ op: 'merge', collection: 'schemaVersion', key: 'singleton', changes: { '': next.schemaVersion }, baseRevision })
  }
  return patches
}

function decodePointer(path: string): string[] {
  if (!path) return []
  return path.slice(1).split('/').map((part) => part.replace(/~1/g, '/').replace(/~0/g, '~'))
}

function getChild(parent: unknown, segment: string): unknown {
  if (segment.startsWith('@id:') && Array.isArray(parent)) {
    return parent.find((item) => itemKey(item, 'id') === segment.slice(4))
  }
  return isRecord(parent) ? parent[segment] : undefined
}

function getParent(root: unknown, path: string): { parent: unknown; key: string } | null {
  const segments = decodePointer(path)
  if (!segments.length) return null
  let parent: unknown = root
  for (const segment of segments.slice(0, -1)) {
    parent = getChild(parent, segment)
    if (parent === undefined || parent === null) return null
  }
  return { parent, key: segments.at(-1)! }
}

function setPointer(root: unknown, path: string, value: unknown): void {
  const target = getParent(root, path)
  if (!target) return
  if (target.key.startsWith('@id:') && Array.isArray(target.parent)) {
    const id = target.key.slice(4)
    const index = target.parent.findIndex((item) => itemKey(item, 'id') === id)
    if (index < 0) target.parent.push(value)
    else target.parent[index] = value
    return
  }
  if (isRecord(target.parent)) target.parent[target.key] = value
}

function deletePointer(root: unknown, path: string): void {
  const target = getParent(root, path)
  if (!target) return
  if (target.key.startsWith('@id:') && Array.isArray(target.parent)) {
    const id = target.key.slice(4)
    const index = target.parent.findIndex((item) => itemKey(item, 'id') === id)
    if (index >= 0) target.parent.splice(index, 1)
  } else if (isRecord(target.parent)) {
    delete target.parent[target.key]
  }
}

function applyChanges(target: unknown, patch: SyncPatch): void {
  for (const [path, value] of Object.entries(patch.changes ?? {})) {
    if (patch.collection === 'settings' && path === '/email') continue
    if (path === '') continue
    setPointer(target, path, value)
  }
  for (const path of patch.deletedFields ?? []) deletePointer(target, path)
}

export function applySyncPatches(data: TimoData, patches: SyncPatch[]): TimoData {
  const next = structuredClone(data)
  for (const patch of patches) {
    const keyField = collectionKeys[patch.collection]
    if (keyField) {
      const collection = next[patch.collection] as unknown[]
      const index = collection.findIndex((item) => itemKey(item, keyField) === patch.key)
      if (patch.op === 'delete') {
        if (index >= 0) collection.splice(index, 1)
      } else if (patch.op === 'upsert' && patch.changes?.[''] !== undefined) {
        const value = patch.changes['']
        if (index >= 0) collection[index] = value
        else collection.push(value)
      } else if (patch.op === 'merge' && index >= 0) {
        applyChanges(collection[index], patch)
      }
      continue
    }

    if (patch.collection === 'settings') {
      const incomingSettings = patch.changes?.['']
      if (patch.op === 'upsert' && isRecord(incomingSettings)) {
        next.settings = {
          ...next.settings,
          ...incomingSettings,
          email: next.settings.email,
        } as unknown as TimoData['settings']
      } else applyChanges(next.settings, patch)
    } else if (patch.collection === 'learningGoal') {
      if (patch.op === 'delete') next.learningGoal = null
      else if (patch.op === 'upsert' && patch.changes?.[''] !== undefined) next.learningGoal = patch.changes[''] as TimoData['learningGoal']
      else if (patch.op === 'merge' && next.learningGoal) applyChanges(next.learningGoal, patch)
    } else if (patch.collection === 'schemaVersion' && patch.changes?.[''] !== undefined) {
      next.schemaVersion = patch.changes[''] as number
    }
  }
  return next
}

export function mergeCommittedPatches(data: TimoData, batches: CommittedPatchBatch[]): TimoData {
  return [...batches]
    .sort((left, right) => left.revision - right.revision)
    .reduce((current, batch) => applySyncPatches(current, batch.patches), data)
}
