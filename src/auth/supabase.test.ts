import { describe, expect, it } from 'vitest'
import { createSupabaseClient } from './supabase'

describe('createSupabaseClient', () => {
  it('returns null when either public configuration value is missing', () => {
    expect(createSupabaseClient({ url: '', anonKey: 'public-test-key' })).toBeNull()
    expect(createSupabaseClient({ url: 'https://project.supabase.co', anonKey: '' })).toBeNull()
  })

  it('creates a client from the public project URL and anon key', () => {
    expect(createSupabaseClient({
      url: 'https://project.supabase.co',
      anonKey: 'public-test-key',
    })).not.toBeNull()
  })
})
