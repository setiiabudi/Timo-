import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { subscribeToRemoteChanges } from './multi-device-coordinator'

function makeSubscription(pending = false) {
  const channel = { on: vi.fn().mockReturnThis(), subscribe: vi.fn().mockReturnThis() }
  const removeChannel = vi.fn().mockResolvedValue('ok')
  const signOut = vi.fn()
  const rpc = vi.fn()
  const client = { channel: vi.fn(() => channel), removeChannel, auth: { signOut }, rpc } as unknown as SupabaseClient
  const callbacks = {
    getRevision: vi.fn(() => 0),
    hasPendingEdits: vi.fn(() => pending),
    onRemoteRevision: vi.fn(),
    onConflict: vi.fn(),
  }
  const stop = subscribeToRemoteChanges(client, 'owner-1', 'local-session', callbacks)
  const receive = channel.on.mock.calls[0]?.[2] as ((payload: unknown) => void) | undefined
  const emit = (row: unknown) => receive?.({ new: row })
  return { channel, removeChannel, signOut, rpc, callbacks, stop, emit, receive }
}

const change = {
  user_id: 'owner-1',
  session_id: 'remote-session',
  revision: 1,
  patches: [{ op: 'untrusted-realtime-content' }],
  is_reset: false,
}

describe('multi-device coordinator', () => {
  it('subscribes only to INSERT hints for the current owner', () => {
    const { channel } = makeSubscription()
    expect(channel.on).toHaveBeenCalledWith('postgres_changes', {
      event: 'INSERT',
      schema: 'public',
      table: 'timo_changes',
      filter: 'user_id=eq.owner-1',
    }, expect.any(Function))
    expect(channel.subscribe).toHaveBeenCalledOnce()
  })

  it('refreshes silently without pending local edits and never forwards Realtime patches', () => {
    const { emit, callbacks, rpc, signOut } = makeSubscription()
    emit(change)
    expect(callbacks.onRemoteRevision).toHaveBeenCalledExactlyOnceWith({
      revision: 1, sessionId: 'remote-session', isReset: false,
    })
    expect(callbacks.onConflict).not.toHaveBeenCalled()
    expect(rpc).not.toHaveBeenCalled()
    expect(signOut).not.toHaveBeenCalled()
  })

  it('notifies about pending edits before requesting a canonical refresh, without revoking', () => {
    const { emit, callbacks, rpc, signOut } = makeSubscription(true)
    emit(change)
    expect(callbacks.onConflict).toHaveBeenCalledExactlyOnceWith({ revision: 1, sessionId: 'remote-session' })
    expect(callbacks.onRemoteRevision).toHaveBeenCalledExactlyOnceWith({
      revision: 1, sessionId: 'remote-session', isReset: false,
    })
    expect(callbacks.onConflict.mock.invocationCallOrder[0])
      .toBeLessThan(callbacks.onRemoteRevision.mock.invocationCallOrder[0])
    expect(rpc).not.toHaveBeenCalled()
    expect(signOut).not.toHaveBeenCalled()
  })

  it('reads pending edits and canonical revision at event time', () => {
    const { emit, callbacks } = makeSubscription()
    emit(change)
    callbacks.hasPendingEdits.mockReturnValue(true)
    emit({ ...change, revision: 2 })
    callbacks.getRevision.mockReturnValue(3)
    emit({ ...change, revision: 3 })
    expect(callbacks.onConflict.mock.calls).toEqual([[{ revision: 2, sessionId: 'remote-session' }]])
    expect(callbacks.onRemoteRevision).toHaveBeenCalledTimes(2)
  })

  it('ignores its own ordinary patches', () => {
    const { emit, callbacks } = makeSubscription(true)
    emit({ ...change, session_id: 'local-session' })
    expect(callbacks.onRemoteRevision).not.toHaveBeenCalled()
    expect(callbacks.onConflict).not.toHaveBeenCalled()
  })

  it.each(['remote-session', 'local-session'])('refreshes a newer reset from %s without a conflict notice', (sessionId) => {
    const { emit, callbacks } = makeSubscription(true)
    emit({ ...change, session_id: sessionId, is_reset: true, patches: [] })
    expect(callbacks.onRemoteRevision).toHaveBeenCalledExactlyOnceWith({
      revision: 1, sessionId, isReset: true,
    })
    expect(callbacks.onConflict).not.toHaveBeenCalled()
  })

  it('deduplicates revisions without suppressing unseen out-of-order notices before refresh finishes', () => {
    const { emit, callbacks } = makeSubscription(true)
    emit({ ...change, revision: 5 })
    emit({ ...change, revision: 5 })
    emit({ ...change, revision: 4, session_id: 'second-remote-session' })
    emit({ ...change, revision: 4, session_id: 'second-remote-session' })
    expect(callbacks.onConflict.mock.calls).toEqual([
      [{ revision: 5, sessionId: 'remote-session' }],
      [{ revision: 4, sessionId: 'second-remote-session' }],
    ])
    expect(callbacks.onRemoteRevision).toHaveBeenCalledTimes(2)
    callbacks.getRevision.mockReturnValue(5)
    emit({ ...change, revision: 3 })
    expect(callbacks.onRemoteRevision).toHaveBeenCalledTimes(2)
  })

  it.each([
    null, undefined, [], 'invalid',
    { ...change, user_id: 'foreign-owner' },
    { ...change, user_id: undefined },
    { ...change, session_id: '' },
    { ...change, session_id: '   ' },
    { ...change, session_id: 123 },
    { ...change, revision: 0 },
    { ...change, revision: -1 },
    { ...change, revision: 1.5 },
    { ...change, revision: '1' },
    { ...change, revision: NaN },
    { ...change, revision: Infinity },
    { ...change, revision: Number.MAX_SAFE_INTEGER + 1 },
    { ...change, patches: null },
    { ...change, patches: {} },
    { ...change, patches: undefined },
    { ...change, is_reset: undefined },
    { ...change, is_reset: 'false' },
    { ...change, is_reset: 0 },
  ].map((row) => [row] as const))('ignores malformed or foreign-owner data: %j', (row) => {
    const { emit, callbacks } = makeSubscription(true)
    expect(() => emit(row)).not.toThrow()
    expect(callbacks.onRemoteRevision).not.toHaveBeenCalled()
    expect(callbacks.onConflict).not.toHaveBeenCalled()
    // An invalid event cannot poison deduplication for the valid revision.
    emit(change)
    expect(callbacks.onRemoteRevision).toHaveBeenCalledTimes(1)
  })

  it('ignores malformed envelopes', () => {
    const { receive, callbacks } = makeSubscription(true)
    for (const payload of [null, undefined, {}, { old: change }]) {
      expect(() => receive?.(payload)).not.toThrow()
    }
    expect(callbacks.onRemoteRevision).not.toHaveBeenCalled()
  })

  it('ignores queued events after idempotent cleanup and removes only its own channel', () => {
    const { stop, emit, callbacks, removeChannel, channel } = makeSubscription(true)
    stop()
    stop()
    emit(change)
    expect(removeChannel).toHaveBeenCalledExactlyOnceWith(channel)
    expect(callbacks.onRemoteRevision).not.toHaveBeenCalled()
    expect(callbacks.onConflict).not.toHaveBeenCalled()
  })
})
