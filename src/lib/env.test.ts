import { describe, expect, it } from 'vitest'
import { parseEnv } from './env'

const jwt = (payload: object) => `h.${btoa(JSON.stringify(payload))}.s`

describe('parseEnv', () => {
  it('returns config when both vars present', () => {
    const env = parseEnv({
      VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
      VITE_SUPABASE_PUBLISHABLE_KEY: jwt({ role: 'anon' }),
    })
    expect(env.supabaseUrl).toBe('http://127.0.0.1:54321')
  })

  it('names every missing var', () => {
    expect(() => parseEnv({})).toThrow(/VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY/)
  })

  it.each([
    ['legacy JWT', jwt({ role: 'service_role' })],
    ['new secret key', 'sb_secret_abc123'],
  ])('rejects a service_role key (%s)', (_label, key) => {
    expect(() =>
      parseEnv({ VITE_SUPABASE_URL: 'http://x', VITE_SUPABASE_PUBLISHABLE_KEY: key }),
    ).toThrow(/service_role/)
  })
})
