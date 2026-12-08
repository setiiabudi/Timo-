import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export interface SupabasePublicConfig {
  url: string
  anonKey: string
}

export function createSupabaseClient(config: SupabasePublicConfig): SupabaseClient | null {
  const url = config.url.trim()
  const anonKey = config.anonKey.trim()
  if (!url || !anonKey) return null

  return createClient(url, anonKey, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
  })
}

export const supabase = createSupabaseClient({
  url: import.meta.env.VITE_SUPABASE_URL ?? '',
  anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY ?? '',
})
