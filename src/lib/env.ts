export interface AppEnv {
  supabaseUrl: string
  supabaseAnonKey: string
}

/**
 * Validates Vite env vars at startup so misconfiguration fails loudly
 * instead of surfacing later as confusing auth/network errors.
 */
export function parseEnv(raw: Record<string, string | undefined>): AppEnv {
  const supabaseUrl = raw.VITE_SUPABASE_URL
  const supabaseAnonKey = raw.VITE_SUPABASE_ANON_KEY
  const missing = [
    !supabaseUrl && 'VITE_SUPABASE_URL',
    !supabaseAnonKey && 'VITE_SUPABASE_ANON_KEY',
  ].filter(Boolean)
  if (missing.length > 0 || !supabaseUrl || !supabaseAnonKey) {
    throw new Error(`Missing env vars: ${missing.join(', ')}. Copy .env.example to .env.local.`)
  }
  if (looksLikeServiceRoleKey(supabaseAnonKey)) {
    throw new Error('VITE_SUPABASE_ANON_KEY is a service_role key. Never ship it to the browser.')
  }
  return { supabaseUrl, supabaseAnonKey }
}

/** Supabase legacy keys are JWTs whose payload carries `role`; new keys use an `sb_secret_` prefix. */
function looksLikeServiceRoleKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true
  const payload = key.split('.')[1]
  if (!payload) return false
  try {
    const json = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as {
      role?: string
    }
    return json.role === 'service_role'
  } catch {
    return false
  }
}
