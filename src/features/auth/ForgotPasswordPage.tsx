import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useServices } from '../../app/services'
import { Field, FormError, SubmitButton } from '../../components/form'
import { AUTH_MESSAGES } from './authErrors'
import { AuthLayout } from './AuthLayout'

export function ForgotPasswordPage() {
  const { auth } = useServices()
  const navigate = useNavigate()
  const initial = ((useLocation().state ?? {}) as { email?: string }).email ?? ''
  const [email, setEmail] = useState(initial)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setPending(true)
    setError(null)
    const result = await auth.requestPasswordReset(email)
    setPending(false)
    if (result.ok) return navigate('/reset', { state: { email: email.trim() } })
    setError(AUTH_MESSAGES[result.issue])
  }

  return (
    <AuthLayout title="Reset your password">
      <form onSubmit={onSubmit}>
        <p className="auth__lead">We&apos;ll email you a 6-digit code to set a new password.</p>
        <FormError>{error}</FormError>
        <Field
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <SubmitButton pending={pending}>Send code</SubmitButton>
      </form>
      <p className="auth__switch">
        <Link to="/login">Back to log in</Link>
      </p>
    </AuthLayout>
  )
}
