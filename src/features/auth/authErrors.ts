/** Minimal shape of a Supabase AuthError we rely on (keeps this module pure + testable). */
export interface AuthErrorLike {
  code?: string | undefined
  status?: number | undefined
  name?: string | undefined
  message?: string | undefined
}

export type AuthIssue =
  | 'invalid-credentials'
  | 'email-not-confirmed'
  | 'already-registered'
  | 'weak-password'
  | 'invalid-code'
  | 'email-rate-limited'
  | 'rate-limited'
  | 'same-password'
  | 'invalid-email'
  | 'network'
  | 'unknown'

export function classifyAuthError(error: AuthErrorLike): AuthIssue {
  switch (error.code) {
    case 'invalid_credentials':
      return 'invalid-credentials'
    case 'email_not_confirmed':
      return 'email-not-confirmed'
    case 'user_already_exists':
    case 'email_exists':
      return 'already-registered'
    case 'weak_password':
      return 'weak-password'
    case 'otp_expired':
    case 'otp_disabled':
      return 'invalid-code'
    case 'over_email_send_rate_limit':
      return 'email-rate-limited'
    case 'over_request_rate_limit':
      return 'rate-limited'
    case 'same_password':
      return 'same-password'
    case 'email_address_invalid':
    case 'validation_failed':
      return 'invalid-email'
  }
  // supabase-js reports network failures as AuthRetryableFetchError with status 0.
  if (error.name === 'AuthRetryableFetchError' || error.status === 0) return 'network'
  return 'unknown'
}

export const AUTH_MESSAGES: Record<AuthIssue, string> = {
  'invalid-credentials':
    "That email and password don't match. Check for typos, or reset your password.",
  'email-not-confirmed': 'Please confirm your email first. We can send you a new code.',
  'already-registered': 'You already have an account with this email. Please log in instead.',
  'weak-password': 'Please use a password with at least 8 characters.',
  'invalid-code': 'That code is wrong or has expired. Check the email or ask for a new code.',
  'email-rate-limited': 'Please wait a minute before asking for another code.',
  'rate-limited': 'Too many attempts. Please wait a few minutes and try again.',
  'same-password': 'Your new password must be different from your old one.',
  'invalid-email': 'Please enter a valid email address.',
  network: "Can't reach the server. Check your internet connection and try again.",
  unknown: 'Something went wrong. Please try again.',
}
