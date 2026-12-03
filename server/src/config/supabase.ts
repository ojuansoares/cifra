import { createClient, SupabaseClient } from '@supabase/supabase-js'
import { env, isSupabaseConfigured } from './env'

const serverOptions = {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
} as const

/**
 * Anon: operações com RLS (padrão).
 * Usado pelo BFF enquanto o auth ainda é local/JWT próprio.
 */
export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null
  return createClient(env.SUPABASE_URL!, env.SUPABASE_ANON_KEY!, serverOptions)
}

/**
 * Service role: admin (ignora RLS) — só no server.
 * Retorna null enquanto SUPABASE_SERVICE_ROLE_KEY estiver vazio.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return null
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, serverOptions)
}
