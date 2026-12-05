// End-to-end auth flows against the local Supabase stack. Run: pnpm test:int
import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import type { Database } from '../../lib/database.types'
import { countMessagesTo, waitForCode } from '../../test/mailpit'
import { createAuthApi } from './authApi'

const url = process.env.VITE_SUPABASE_URL as string
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY as string

/** Fresh client per "browser" so sessions never leak between scenarios. */
const newClient = () =>
  createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

const uniqueEmail = (tag: string) =>
  `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`

const PASSWORD = 'correct-horse-42'

/** Signs up and confirms a brand-new account; returns its email. */
async function confirmedAccount(tag: string): Promise<string> {
  const email = uniqueEmail(tag)
  const auth = createAuthApi(newClient())
  const seen = await countMessagesTo(email)
  expect(await auth.signUp(email, PASSWORD)).toEqual({ status: 'needs-verification' })
  const code = await waitForCode(email, seen)
  expect(await auth.verifySignupCode(email, code)).toEqual({ ok: true })
  return email
}

describe('sign up', () => {
  it('asks a new user to verify, then signs them in with the emailed code', async () => {
    const email = uniqueEmail('signup')
    const client = newClient()
    const auth = createAuthApi(client)

    const seen = await countMessagesTo(email)
    expect(await auth.signUp(email, PASSWORD)).toEqual({ status: 'needs-verification' })

    // Not confirmed yet -> login points back to verification.
    expect(await createAuthApi(newClient()).signIn(email, PASSWORD)).toEqual({
      status: 'needs-verification',
    })

    const code = await waitForCode(email, seen)
    expect(await auth.verifySignupCode(email, code)).toEqual({ ok: true })

    const { data } = await client.auth.getUser()
    expect(data.user?.email).toBe(email)

    // Signup trigger created the profile, readable under RLS by its owner.
    const profile = await client.from('profiles').select('id, onboarded_at').single()
    expect(profile.error).toBeNull()
    expect(profile.data?.onboarded_at).toBeNull()
  })

  it('tells an existing user they already have an account', async () => {
    const email = await confirmedAccount('dupe')
    expect(await createAuthApi(newClient()).signUp(email, 'another-pass-99')).toEqual({
      status: 'already-registered',
    })
  })

  it('treats email case and spaces as the same account', async () => {
    const email = await confirmedAccount('case')
    const shouted = `  ${email.toUpperCase()} `
    expect(await createAuthApi(newClient()).signUp(shouted, PASSWORD)).toEqual({
      status: 'already-registered',
    })
    expect(await createAuthApi(newClient()).signIn(shouted, PASSWORD)).toEqual({
      status: 'signed-in',
    })
  })

  it('rejects passwords shorter than 8 characters', async () => {
    expect(await createAuthApi(newClient()).signUp(uniqueEmail('weak'), 'short')).toEqual({
      status: 'error',
      issue: 'weak-password',
    })
  })

  it('rejects a wrong confirmation code', async () => {
    const email = uniqueEmail('badcode')
    const auth = createAuthApi(newClient())
    await auth.signUp(email, PASSWORD)
    expect(await auth.verifySignupCode(email, '000000')).toEqual({
      ok: false,
      issue: 'invalid-code',
    })
  })
})

describe('log in', () => {
  it('signs in with the right password and rejects the wrong one', async () => {
    const email = await confirmedAccount('login')
    expect(await createAuthApi(newClient()).signIn(email, PASSWORD)).toEqual({
      status: 'signed-in',
    })
    expect(await createAuthApi(newClient()).signIn(email, 'wrong-password')).toEqual({
      status: 'error',
      issue: 'invalid-credentials',
    })
  })
})

describe('password reset', () => {
  it('resets the password with an emailed code', async () => {
    const email = await confirmedAccount('reset')
    // Supabase enforces max_frequency (60s) between emails to one address.
    await new Promise((r) => setTimeout(r, 61_000))

    const auth = createAuthApi(newClient())
    const seen = await countMessagesTo(email)
    expect(await auth.requestPasswordReset(email)).toEqual({ ok: true })
    const code = await waitForCode(email, seen)

    expect(await auth.resetPassword(email, code, 'brand-new-pass-7')).toEqual({ ok: true })
    expect(await createAuthApi(newClient()).signIn(email, PASSWORD)).toMatchObject({
      status: 'error',
    })
    expect(await createAuthApi(newClient()).signIn(email, 'brand-new-pass-7')).toEqual({
      status: 'signed-in',
    })
  }, 90_000)
})
