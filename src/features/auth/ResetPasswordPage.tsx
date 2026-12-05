import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useServices } from '../../app/services'
import {
  CodeField,
  Field,
  FormError,
  Notice,
  PasswordField,
  SubmitButton,
} from '../../components/form'
import { AUTH_MESSAGES } from './authErrors'
import { AuthLayout } from './AuthLayout'
import { ResendCodeButton } from './ResendCodeButton'

export function ResetPasswordPage() {
  const { auth } = useServices()
  const navigate = useNavigate()
  const sentTo = ((useLocation().state ?? {}) as { email?: string }).email
  const [email, setEmail] = useState(sentTo ?? '')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(
    sentTo ? `If ${sentTo} has an account, we sent it a 6-digit code.` : null,
  )

  async function resend(): Promise<boolean> {
    setError(null)
    const result = await auth.requestPasswordReset(email)
    if (result.ok) {
      setNotice(`We sent a new code to ${email.trim()}.`)
      return true
    }
    setError(AUTH_MESSAGES[result.issue])
    return false
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setPending(true)
    setError(null)
    const result = await auth.resetPassword(email, code, password)
    setPending(false)
    if (result.ok) return navigate('/home', { replace: true })
    setError(AUTH_MESSAGES[result.issue])
  }

  return (
    <AuthLayout title="Choose a new password">
      <form onSubmit={onSubmit}>
        <Notice>{notice}</Notice>
        <FormError>{error}</FormError>
        {!sentTo && (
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
        <PasswordField
          label="New password"
          name="new-password"
          autoComplete="new-password"
          minLength={8}
          required
          hint="At least 8 characters."
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <SubmitButton pending={pending}>Save new password</SubmitButton>
      </form>
      <p className="auth__switch">
        <ResendCodeButton onResend={resend} startCoolingDown={Boolean(sentTo)} />
      </p>
      <p className="auth__switch">
        <Link to="/login">Back to log in</Link>
      </p>
    </AuthLayout>
  )
}
