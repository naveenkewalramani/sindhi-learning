import type { SupabaseClient, User } from '@supabase/supabase-js'
import type { Database } from '../../lib/database.types'
import { classifyAuthError, type AuthErrorLike, type AuthIssue } from './authErrors'

export type AuthResult = { ok: true } | { ok: false; issue: AuthIssue }

export type SignUpResult =
  | { status: 'needs-verification' }
  | { status: 'already-registered' }
  | { status: 'signed-in' }
  | { status: 'error'; issue: AuthIssue }

export type SignInResult =
  { status: 'signed-in' } | { status: 'needs-verification' } | { status: 'error'; issue: AuthIssue }

/**
 * With email confirmation on, Supabase hides "already registered" behind a
 * fake success: the returned user has an empty `identities` array. We
 * deliberately surface it (product decision: tell people to log in instead).
 */
export function classifySignUp(result: {
  user: Pick<User, 'identities'> | null
  hasSession: boolean
  error: AuthErrorLike | null
}): SignUpResult {
  if (result.error) {
    const issue = classifyAuthError(result.error)
    return issue === 'already-registered'
      ? { status: 'already-registered' }
      : { status: 'error', issue }
  }
  if (result.user && result.user.identities?.length === 0) return { status: 'already-registered' }
  if (result.hasSession) return { status: 'signed-in' }
  return { status: 'needs-verification' }
}

const normalizeEmail = (email: string) => email.trim().toLowerCase()
const fail = (error: AuthErrorLike): AuthResult => ({ ok: false, issue: classifyAuthError(error) })

/** Email + password auth with 6-digit email codes. Client is injected for testability. */
export function createAuthApi(client: SupabaseClient<Database>) {
  return {
    async signUp(email: string, password: string): Promise<SignUpResult> {
      const { data, error } = await client.auth.signUp({ email: normalizeEmail(email), password })
      return classifySignUp({ user: data.user, hasSession: data.session !== null, error })
    },

    async signIn(email: string, password: string): Promise<SignInResult> {
      const { error } = await client.auth.signInWithPassword({
        email: normalizeEmail(email),
        password,
      })
      if (!error) return { status: 'signed-in' }
      const issue = classifyAuthError(error)
      return issue === 'email-not-confirmed'
        ? { status: 'needs-verification' }
        : { status: 'error', issue }
    },

    async verifySignupCode(email: string, code: string): Promise<AuthResult> {
      const { error } = await client.auth.verifyOtp({
        email: normalizeEmail(email),
        token: code.trim(),
        type: 'email',
      })
      return error ? fail(error) : { ok: true }
    },

    async resendSignupCode(email: string): Promise<AuthResult> {
      const { error } = await client.auth.resend({ type: 'signup', email: normalizeEmail(email) })
      return error ? fail(error) : { ok: true }
    },

    async requestPasswordReset(email: string): Promise<AuthResult> {
      const { error } = await client.auth.resetPasswordForEmail(normalizeEmail(email))
      return error ? fail(error) : { ok: true }
    },

    /** Verifies the emailed reset code (which signs the user in), then sets the new password. */
    async resetPassword(email: string, code: string, newPassword: string): Promise<AuthResult> {
      const verified = await client.auth.verifyOtp({
        email: normalizeEmail(email),
        token: code.trim(),
        type: 'recovery',
      })
      if (verified.error) return fail(verified.error)
      const { error } = await client.auth.updateUser({ password: newPassword })
      return error ? fail(error) : { ok: true }
    },

    async signOut(): Promise<void> {
      await client.auth.signOut()
    },
  }
}

export type AuthApi = ReturnType<typeof createAuthApi>
