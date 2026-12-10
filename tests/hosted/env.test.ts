import { describe, expect, it } from 'vitest'
import {
  DEFAULT_TEST_EMAIL_DOMAIN,
  isTestEmail,
  requireHostedTestEnv,
  staleTestUsers,
  testEmail,
  testPassword,
} from './env'

const ok = {
  E2E_ALLOW_HOSTED: '1',
  VITE_SUPABASE_URL: 'https://x.supabase.co',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_abc',
  SUPABASE_SECRET_KEY: 'sb_secret_abc',
}

describe('requireHostedTestEnv', () => {
  it('returns the settings when opted in and complete', () => {
    expect(requireHostedTestEnv(ok)).toEqual({
      url: 'https://x.supabase.co',
      publishableKey: 'sb_publishable_abc',
      secretKey: 'sb_secret_abc',
      emailDomain: DEFAULT_TEST_EMAIL_DOMAIN,
    })
  })

  it.each([
    ['not opted in', { ...ok, E2E_ALLOW_HOSTED: undefined }, /E2E_ALLOW_HOSTED=1/],
    ['opted in with another value', { ...ok, E2E_ALLOW_HOSTED: 'true' }, /E2E_ALLOW_HOSTED=1/],
    ['no secret key', { ...ok, SUPABASE_SECRET_KEY: undefined }, /Missing SUPABASE_SECRET_KEY/],
    ['no URL', { ...ok, VITE_SUPABASE_URL: '' }, /Missing VITE_SUPABASE_URL/],
    [
      'a publishable key as secret',
      { ...ok, SUPABASE_SECRET_KEY: 'sb_publishable_x' },
      /sb_secret_/,
    ],
    ['keys swapped', { ...ok, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_x' }, /Swap them/],
    ['a bad email domain', { ...ok, E2E_EMAIL_DOMAIN: 'nodot' }, /not a domain/],
  ])('refuses %s', (_name, raw, message) => {
    expect(() => requireHostedTestEnv(raw)).toThrow(message)
  })

  it('accepts another email domain, lower-cased', () => {
    expect(
      requireHostedTestEnv({ ...ok, E2E_EMAIL_DOMAIN: ' Mail.Example.org ' }).emailDomain,
    ).toBe('mail.example.org')
  })
})

describe('test emails', () => {
  it('are unique, lower case and recognised', () => {
    const a = testEmail('t.test', 0)
    const b = testEmail('t.test', 0)
    expect(a).not.toBe(b)
    expect(a).toBe(a.toLowerCase())
    expect(isTestEmail(a, 't.test')).toBe(true)
  })

  it.each([
    ['a real address', 'naveen@gmail.com'],
    ['the test prefix on another domain', 'e2e-1-a-1@gmail.com'],
    ['the domain without the prefix', 'parent@t.test'],
    ['a look-alike domain', 'e2e-1-a-1@evil-t.test.com'],
    ['no address', undefined],
  ])('reject %s', (_name, email) => {
    expect(isTestEmail(email, 't.test')).toBe(false)
  })
})

describe('staleTestUsers', () => {
  const now = Date.parse('2026-12-08T12:00:00Z')
  const users = [
    { id: 'old', email: 'e2e-1-a-1@t.test', created_at: '2026-12-08T10:00:00Z' },
    { id: 'fresh', email: 'e2e-2-b-2@t.test', created_at: '2026-12-08T11:30:00Z' },
    { id: 'real', email: 'naveen@gmail.com', created_at: '2026-01-01T00:00:00Z' },
    { id: 'phone', created_at: '2026-01-01T00:00:00Z' },
  ]

  it('picks only test users older than an hour', () => {
    expect(staleTestUsers(users, 't.test', now).map((u) => u.id)).toEqual(['old'])
  })
})

it('test passwords have letters, digits and length', () => {
  expect(testPassword()).toMatch(/^Pw-[a-z0-9]+-42$/)
  expect(testPassword().length).toBeGreaterThanOrEqual(10)
})
