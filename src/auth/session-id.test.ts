import { describe, expect, it } from 'vitest'
import { getSessionId } from './session-id'

function encodeBase64Url(value: string): string {
  return btoa(value).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')
}

describe('getSessionId', () => {
  it('reads the session_id claim from a JWT payload', () => {
    const payload = encodeBase64Url(JSON.stringify({ sub: 'user-1', session_id: 'session-1' }))

    expect(getSessionId(`header.${payload}.signature`)).toBe('session-1')
  })

  it('returns null when the claim is missing or is not a string', () => {
    expect(getSessionId(`header.${encodeBase64Url('{"sub":"user-1"}')}.signature`)).toBeNull()
    expect(getSessionId(`header.${encodeBase64Url('{"session_id":42}')}.signature`)).toBeNull()
  })

  it('returns null for malformed tokens and payloads', () => {
    expect(getSessionId('')).toBeNull()
    expect(getSessionId('not-a-jwt')).toBeNull()
    expect(getSessionId('header.%%%invalid%%%.signature')).toBeNull()
    expect(getSessionId(`header.${encodeBase64Url('{broken json')}.signature`)).toBeNull()
  })
})
