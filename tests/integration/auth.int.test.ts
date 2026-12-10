// Real Auth against hosted Supabase. No email is ever sent: codes come from the admin API.
import { afterAll, describe, expect, it } from 'vitest'
import { createAuthApi } from '../../src/features/auth/authApi'
import { createUnconfirmedUser, recoveryCode, userClient } from '../hosted/admin'
import { testEmail, testPassword } from '../hosted/env'
import { hostedSuite } from '../hosted/users'

const suite = hostedSuite()
afterAll(() => suite.cleanup())

const freshAuth = () => {
  const client = userClient(suite.env)
  return { client, auth: createAuthApi(client) }
}
const wrongCode = (code: string) => (code.startsWith('0') ? '1' : '0').repeat(code.length)

describe('sign in', () => {
  it('signs a confirmed user in, and the trigger has made their profile', async () => {
    const user = await suite.confirmedUser()
    const { client, auth } = freshAuth()

    expect(await auth.signIn(user.email, user.password)).toEqual({ status: 'signed-in' })
    const { data, error } = await client.from('profiles').select('id, xp').eq('id', user.id)
    expect(error).toBeNull()
    expect(data).toEqual([{ id: user.id, xp: 0 }])
  })

  it('treats the email as case-insensitive', async () => {
    const user = await suite.confirmedUser()
    expect(await freshAuth().auth.signIn(` ${user.email.toUpperCase()} `, user.password)).toEqual({
      status: 'signed-in',
    })
  })

  it('rejects a wrong password', async () => {
    const user = await suite.confirmedUser()
    expect(await freshAuth().auth.signIn(user.email, 'not-the-password-1')).toEqual({
      status: 'error',
      issue: 'invalid-credentials',
    })
  })

  it('asks an unconfirmed user to verify first', async () => {
    const user = suite.track(await createUnconfirmedUser(suite.admin, suite.env))
    expect(await freshAuth().auth.signIn(user.email, user.password)).toEqual({
      status: 'needs-verification',
    })
  })
})

describe('sign up', () => {
  it('confirms the email with the code and signs the user in', async () => {
    const user = suite.track(await createUnconfirmedUser(suite.admin, suite.env))
    const { client, auth } = freshAuth()

    expect(await auth.verifySignupCode(user.email, wrongCode(user.code))).toEqual({
      ok: false,
      issue: 'invalid-code',
    })
    expect(await auth.verifySignupCode(user.email, user.code)).toEqual({ ok: true })
    const { data } = await client.auth.getSession()
    expect(data.session?.user.id).toBe(user.id)
  })

  it('says when the email is already registered (no email is sent)', async () => {
    const user = await suite.confirmedUser()
    expect(await freshAuth().auth.signUp(user.email, testPassword())).toEqual({
      status: 'already-registered',
    })
  })

  it('rejects a weak password before creating anyone', async () => {
    const email = testEmail(suite.env.emailDomain)
    expect(await freshAuth().auth.signUp(email, 'abc')).toEqual({
      status: 'error',
      issue: 'weak-password',
    })
  })
})

describe('password reset', () => {
  it('sets a new password with the reset code', async () => {
    const user = await suite.confirmedUser()
    const code = await recoveryCode(suite.admin, user.email)
    const newPassword = testPassword()

    expect(await freshAuth().auth.resetPassword(user.email, code, newPassword)).toEqual({
      ok: true,
    })
    expect(await freshAuth().auth.signIn(user.email, newPassword)).toEqual({ status: 'signed-in' })
    expect(await freshAuth().auth.signIn(user.email, user.password)).toEqual({
      status: 'error',
      issue: 'invalid-credentials',
    })
  })

  it('rejects a wrong reset code', async () => {
    const user = await suite.confirmedUser()
    const code = await recoveryCode(suite.admin, user.email)
    expect(
      await freshAuth().auth.resetPassword(user.email, wrongCode(code), testPassword()),
    ).toEqual({
      ok: false,
      issue: 'invalid-code',
    })
  })
})
