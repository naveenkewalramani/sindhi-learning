// Settings for tests that run against hosted Supabase. Pure: no I/O, unit-tested.

export interface HostedTestEnv {
  url: string
  publishableKey: string
  secretKey: string
  emailDomain: string
}

/** Reserved TLD (RFC 2606): addresses here can never receive mail. */
export const DEFAULT_TEST_EMAIL_DOMAIN = 'sindhi-learning.test'

export class HostedTestsDisabledError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'HostedTestsDisabledError'
  }
}

/**
 * Hosted Supabase is the future production database. Refuse to run unless the caller opted in
 * with E2E_ALLOW_HOSTED=1, and fail with instructions if a key is missing or the wrong kind.
 */
export function requireHostedTestEnv(raw: Record<string, string | undefined>): HostedTestEnv {
  if (raw.E2E_ALLOW_HOSTED !== '1') {
    throw new HostedTestsDisabledError(
      'These tests create and delete users in hosted Supabase. Set E2E_ALLOW_HOSTED=1 to run them.',
    )
  }
  const url = raw.VITE_SUPABASE_URL
  const publishableKey = raw.VITE_SUPABASE_PUBLISHABLE_KEY
  const secretKey = raw.SUPABASE_SECRET_KEY
  const missing = [
    !url && 'VITE_SUPABASE_URL',
    !publishableKey && 'VITE_SUPABASE_PUBLISHABLE_KEY',
    !secretKey && 'SUPABASE_SECRET_KEY',
  ].filter(Boolean)
  if (missing.length > 0 || !url || !publishableKey || !secretKey) {
    throw new HostedTestsDisabledError(
      `Missing ${missing.join(', ')} in .env.local. The secret key is under Project Settings → API keys (sb_secret_…).`,
    )
  }
  if (!secretKey.startsWith('sb_secret_')) {
    throw new HostedTestsDisabledError('SUPABASE_SECRET_KEY must be a secret key (sb_secret_…).')
  }
  if (publishableKey.startsWith('sb_secret_')) {
    throw new HostedTestsDisabledError('VITE_SUPABASE_PUBLISHABLE_KEY is a secret key. Swap them.')
  }
  const emailDomain = (raw.E2E_EMAIL_DOMAIN ?? DEFAULT_TEST_EMAIL_DOMAIN).trim().toLowerCase()
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(emailDomain)) {
    throw new HostedTestsDisabledError(`E2E_EMAIL_DOMAIN "${emailDomain}" is not a domain.`)
  }
  return { url, publishableKey, secretKey, emailDomain }
}

let counter = 0

/** Unique per call: `e2e-<time>-<random>-<n>@<domain>`. Lower case, so it survives normalising. */
export function testEmail(domain: string, now: number = Date.now()): string {
  counter += 1
  const random = Math.random().toString(36).slice(2, 7)
  return `e2e-${now.toString(36)}-${random}-${counter}@${domain}`
}

export function isTestEmail(email: string | undefined, domain: string): boolean {
  return Boolean(email && /^e2e-[a-z0-9-]+@/.test(email) && email.endsWith(`@${domain}`))
}

/** Test users older than `maxAgeMs`: left behind by a crashed or interrupted run. */
export function staleTestUsers<T extends { email?: string; created_at: string }>(
  users: readonly T[],
  domain: string,
  now: number,
  maxAgeMs: number = 60 * 60 * 1000,
): T[] {
  return users.filter(
    (u) => isTestEmail(u.email, domain) && now - Date.parse(u.created_at) > maxAgeMs,
  )
}

/** A password Supabase accepts (length, digits, letters) that differs per run. */
export function testPassword(): string {
  return `Pw-${Math.random().toString(36).slice(2, 10)}-42`
}
