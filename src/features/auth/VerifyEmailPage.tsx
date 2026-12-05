import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useServices } from '../../app/services'
import { CodeField, Field, FormError, Notice, SubmitButton } from '../../components/form'
import { AUTH_MESSAGES } from './authErrors'
import { AuthLayout } from './AuthLayout'
import { ResendCodeButton } from './ResendCodeButton'

interface VerifyState {
  email?: string
  /** Arrived from login with an unconfirmed account: send a fresh code on arrival. */
  resend?: boolean
}

export function VerifyEmailPage() {
  const { auth } = useServices()
  const navigate = useNavigate()
  const state = (useLocation().state ?? {}) as VerifyState
  const [email, setEmail] = useState(state.email ?? '')
  const [code, setCode] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(
    state.email && !state.resend ? `We sent a 6-digit code to ${state.email}.` : null,
  )
  const autoResent = useRef(false)

  async function resend(): Promise<boolean> {
    setError(null)
    const result = await auth.resendSignupCode(email)
    if (result.ok) {
      setNotice(`We sent a new code to ${email.trim()}.`)
      return true
    }
    setError(AUTH_MESSAGES[result.issue])
    return false
  }

  const { resend: resendOnArrival, email: arrivalEmail } = state
  useEffect(() => {
    // Ref guard: StrictMode runs effects twice in dev; send only one email.
    if (!resendOnArrival || !arrivalEmail || autoResent.current) return
    autoResent.current = true
    void auth.resendSignupCode(arrivalEmail).then((result) => {
      if (result.ok) setNotice(`We sent a new code to ${arrivalEmail}.`)
      else setError(AUTH_MESSAGES[result.issue])
    })
  }, [auth, resendOnArrival, arrivalEmail])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setPending(true)
    setError(null)
    const result = await auth.verifySignupCode(email, code)
    setPending(false)
    if (result.ok) return navigate('/onboarding', { replace: true })
    setError(AUTH_MESSAGES[result.issue])
  }

  return (
    <AuthLayout title="Check your email">
      <form onSubmit={onSubmit}>
        <Notice>{notice}</Notice>
        <FormError>{error}</FormError>
        {!state.email && (
          <Field
            label="Email"
            type="email"
            name="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        )}
        <CodeField value={code} onChange={setCode} />
        <SubmitButton pending={pending}>Confirm email</SubmitButton>
      </form>
      <p className="auth__switch">
        Didn&apos;t get it? Check spam, or{' '}
        <ResendCodeButton onResend={resend} startCoolingDown={Boolean(state.email)} />
      </p>
      <p className="auth__switch">
        <Link to="/login">Back to log in</Link>
      </p>
    </AuthLayout>
  )
}
