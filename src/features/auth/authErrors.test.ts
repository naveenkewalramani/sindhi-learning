import { describe, expect, it } from 'vitest'
import { classifySignUp } from './authApi'
import { AUTH_MESSAGES, classifyAuthError, type AuthIssue } from './authErrors'

describe('classifyAuthError', () => {
  it.each<[string, AuthIssue]>([
    ['invalid_credentials', 'invalid-credentials'],
    ['email_not_confirmed', 'email-not-confirmed'],
    ['user_already_exists', 'already-registered'],
    ['email_exists', 'already-registered'],
    ['weak_password', 'weak-password'],
    ['otp_expired', 'invalid-code'],
    ['over_email_send_rate_limit', 'email-rate-limited'],
    ['over_request_rate_limit', 'rate-limited'],
    ['same_password', 'same-password'],
    ['email_address_invalid', 'invalid-email'],
  ])('maps %s -> %s', (code, issue) => {
    expect(classifyAuthError({ code })).toBe(issue)
  })

  it('detects network failures', () => {
    expect(classifyAuthError({ name: 'AuthRetryableFetchError', status: 0 })).toBe('network')
  })

  it('falls back to unknown', () => {
    expect(classifyAuthError({ code: 'something_new' })).toBe('unknown')
  })

  it('has a friendly message for every issue', () => {
    for (const message of Object.values(AUTH_MESSAGES)) expect(message.length).toBeGreaterThan(10)
  })
})

describe('classifySignUp', () => {
  it('needs verification when a new user has no session yet', () => {
    expect(
      classifySignUp({ user: { identities: [{} as never] }, hasSession: false, error: null }),
    ).toEqual({
      status: 'needs-verification',
    })
  })

  it('spots an existing account behind Supabase’s obfuscated success (empty identities)', () => {
    expect(classifySignUp({ user: { identities: [] }, hasSession: false, error: null })).toEqual({
      status: 'already-registered',
    })
  })

  it('spots an existing account when Supabase returns an explicit error', () => {
    expect(
      classifySignUp({ user: null, hasSession: false, error: { code: 'user_already_exists' } }),
    ).toEqual({
      status: 'already-registered',
    })
  })

  it('is signed in straight away when confirmation is disabled', () => {
    expect(
      classifySignUp({ user: { identities: [{} as never] }, hasSession: true, error: null }),
    ).toEqual({
      status: 'signed-in',
    })
  })
})
