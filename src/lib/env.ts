export interface AppEnv {
  supabaseUrl: string
  supabasePublishableKey: string
}

/**
 * Validates Vite env vars at startup so misconfiguration fails loudly
 * instead of surfacing later as confusing auth/network errors.
 */
export function parseEnv(raw: Record<string, string | undefined>): AppEnv {
  const supabaseUrl = raw.VITE_SUPABASE_URL
  const supabasePublishableKey = raw.VITE_SUPABASE_PUBLISHABLE_KEY
  const missing = [
    !supabaseUrl && 'VITE_SUPABASE_URL',
    !supabasePublishableKey && 'VITE_SUPABASE_PUBLISHABLE_KEY',
  ].filter(Boolean)
  if (missing.length > 0 || !supabaseUrl || !supabasePublishableKey) {
    throw new Error(`Missing env vars: ${missing.join(', ')}. Copy .env.example to .env.local.`)
  }
  if (looksLikeServiceRoleKey(supabasePublishableKey)) {
    throw new Error(
      'VITE_SUPABASE_PUBLISHABLE_KEY is a service_role key. Never ship it to the browser.',
    )
  }
  return { supabaseUrl, supabasePublishableKey }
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
