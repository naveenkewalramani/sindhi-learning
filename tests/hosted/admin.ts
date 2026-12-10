// Admin helpers for hosted tests. Uses the secret key: Node only, never imported by app code.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../src/lib/database.types'
import { isTestEmail, staleTestUsers, testEmail, testPassword, type HostedTestEnv } from './env'

export type Client = SupabaseClient<Database>

const noSession = { auth: { persistSession: false, autoRefreshToken: false } }

export function adminClient(env: HostedTestEnv): Client {
  return createClient<Database>(env.url, env.secretKey, noSession)
}

/** A fresh browser-like client (publishable key), with its own session. */
export function userClient(env: HostedTestEnv): Client {
  return createClient<Database>(env.url, env.publishableKey, noSession)
}

export interface TestUser {
  id: string
  email: string
  password: string
}

/** Confirmed user, ready to sign in. No email is sent. */
export async function createConfirmedUser(admin: Client, env: HostedTestEnv): Promise<TestUser> {
  const email = testEmail(env.emailDomain)
  const password = testPassword()
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (error) throw error
  return { id: data.user.id, email, password }
}

/** Unconfirmed user plus the sign-up code an email would have carried. No email is sent. */
export async function createUnconfirmedUser(
  admin: Client,
  env: HostedTestEnv,
): Promise<TestUser & { code: string }> {
  const email = testEmail(env.emailDomain)
  const password = testPassword()
  const { data, error } = await admin.auth.admin.generateLink({ type: 'signup', email, password })
  if (error) throw error
  return { id: data.user.id, email, password, code: data.properties.email_otp }
}

/** The password-reset code an email would have carried. No email is sent. */
export async function recoveryCode(admin: Client, email: string): Promise<string> {
  const { data, error } = await admin.auth.admin.generateLink({ type: 'recovery', email })
  if (error) throw error
  return data.properties.email_otp
}

/** Pretend time passed: every scheduled item of this learner is due. */
export async function makeReviewsDue(admin: Client, userId: string): Promise<number> {
  const { data, error } = await admin
    .from('review_items')
    .update({ due_on: '2000-01-01' })
    .eq('user_id', userId)
    .select('id')
  if (error) throw error
  return data.length
}

/** Deletes a test user; their profile, progress and reviews cascade. Refuses real users. */
export async function deleteTestUser(admin: Client, env: HostedTestEnv, user: TestUser) {
  if (!isTestEmail(user.email, env.emailDomain)) {
    throw new Error(`Refusing to delete ${user.email}: not a test user`)
  }
  const { error } = await admin.auth.admin.deleteUser(user.id)
  if (error && error.status !== 404) throw error
}

/** Deletes test users older than an hour (left by crashed runs). Returns how many. */
export async function sweepTestUsers(admin: Client, env: HostedTestEnv): Promise<number> {
  let removed = 0
  const now = Date.now()
  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw error
    for (const user of staleTestUsers(data.users, env.emailDomain, now)) {
      await deleteTestUser(admin, env, { id: user.id, email: user.email!, password: '' })
      removed += 1
    }
    if (data.users.length < 1000) return removed
  }
}
